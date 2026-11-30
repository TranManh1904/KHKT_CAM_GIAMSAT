import argparse
import base64
import json
import time
from pathlib import Path
import cv2
import numpy as np
from ultralytics import YOLO
import urllib.request


def post_alert_to_ui(ev: dict, endpoint: str = "http://127.0.0.1:3000/api/ai-alerts"):
    data = json.dumps(ev, ensure_ascii=False).encode("utf-8")
    req = urllib.request.Request(
        endpoint,
        data=data,
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=2) as resp:
            _ = resp.read()
    except Exception as exc:
        print(f"[WARN] Không gửi được sự kiện lên UI: {exc}", flush=True)


class CameraVideoProcessor:
    def __init__(self, model: YOLO, alert_dir: str = "alerts_output"):
        self.model = model
        self.alert_dir = Path(alert_dir)
        self.alert_dir.mkdir(parents=True, exist_ok=True)

    @staticmethod
    def build_roi_contour(roi_polygon: list[dict], width: int, height: int) -> np.ndarray | None:
        if not roi_polygon or len(roi_polygon) < 3:
            return None
        pts = np.array(
            [[int(pt["x"] * width), int(pt["y"] * height)] for pt in roi_polygon],
            dtype=np.int32,
        )
        return pts.reshape((-1, 1, 2))

    @staticmethod
    def _encode_jpeg_base64(frame: np.ndarray, quality: int = 80) -> str:
        ok, buf = cv2.imencode(".jpg", frame, [int(cv2.IMWRITE_JPEG_QUALITY), quality])
        if not ok:
            return ""
        return "data:image/jpeg;base64," + base64.b64encode(buf.tobytes()).decode("ascii")

    def process_stream(
        self,
        camera_id: str,
        video_path: str,
        roi_polygon: list[dict],
        loop: bool = True,
        alert_hold_sec: float = 2.0,
        alert_cooldown_sec: float = 5.0,
        detect_stand_up: bool = True,
        detect_out_of_roi: bool = True,
        on_frame=None,
        on_alert=None,
    ):
        cap = cv2.VideoCapture(video_path)
        if not cap.isOpened():
            raise RuntimeError(f"Không mở được video: {video_path}")

        stand_since: float | None = None
        out_of_roi_since: float | None = None
        last_stand_alert_ts: float = 0.0
        last_roi_alert_ts: float = 0.0
        alert_seq = 0

        try:
            while True:
                ok, frame = cap.read()
                if not ok or frame is None:
                    if loop:
                        cap.set(cv2.CAP_PROP_POS_FRAMES, 0)
                        stand_since = None
                        out_of_roi_since = None
                        continue
                    break

                h, w = frame.shape[:2]
                roi_contour = self.build_roi_contour(roi_polygon, w, h)

                # Nhận diện người (class 0) trên khung hình thật
                results = self.model.predict(frame, classes=[0], conf=0.45, verbose=False)

                seated_inside_count = 0
                standing_items = []
                outside_items = []

                for r in results:
                    if r.boxes is None:
                        continue
                    for box in r.boxes.xyxy.cpu().numpy():
                        x1, y1, x2, y2 = map(int, box[:4])
                        box_w = max(1, x2 - x1)
                        box_h = max(1, y2 - y1)
                        aspect_ratio = box_h / box_w
                        foot_pt = (int((x1 + x2) / 2), int(y2))

                        is_inside_roi = True
                        if roi_contour is not None:
                            is_inside_roi = cv2.pointPolygonTest(roi_contour, foot_pt, False) >= 0

                        # Nhận diện tư thế đứng dậy: dáng đứng cao rõ (aspect_ratio >= 1.45)
                        # và đủ lớn theo chiều cao khung hình
                        is_standing = (
                            detect_stand_up
                            and aspect_ratio >= 1.45
                            and box_h >= int(h * 0.22)
                        )

                        if is_standing:
                            standing_items.append({
                                "bbox": [x1, y1, x2, y2],
                                "foot": foot_pt,
                                "inRoi": bool(is_inside_roi),
                                "aspectRatio": round(float(aspect_ratio), 2),
                            })
                            cv2.rectangle(frame, (x1, y1), (x2, y2), (0, 0, 255), 3)
                            cv2.circle(frame, foot_pt, 5, (0, 0, 255), -1)
                            cv2.putText(
                                frame,
                                "STAND UP",
                                (x1, max(22, y1 - 8)),
                                cv2.FONT_HERSHEY_SIMPLEX,
                                0.65,
                                (0, 0, 255),
                                2,
                            )
                        elif is_inside_roi:
                            seated_inside_count += 1
                            cv2.rectangle(frame, (x1, y1), (x2, y2), (16, 185, 129), 2)
                            cv2.circle(frame, foot_pt, 4, (16, 185, 129), -1)
                        else:
                            outside_items.append({"bbox": [x1, y1, x2, y2], "foot": foot_pt})
                            cv2.rectangle(frame, (x1, y1), (x2, y2), (0, 165, 255), 2)
                            cv2.circle(frame, foot_pt, 4, (0, 165, 255), -1)

                # Vẽ đa giác ROI thật nếu có
                if roi_contour is not None:
                    overlay = frame.copy()
                    cv2.fillPoly(overlay, [roi_contour], (255, 180, 56))
                    frame = cv2.addWeighted(overlay, 0.15, frame, 0.85, 0)
                    cv2.polylines(frame, [roi_contour], isClosed=True, color=(255, 190, 56), thickness=2)

                now = time.time()

                # 1. Kiểm tra sự kiện học sinh đứng dậy / rời khỏi chỗ
                stand_alert_active = False
                if detect_stand_up and len(standing_items) > 0:
                    if stand_since is None:
                        stand_since = now
                    elif (now - stand_since) >= alert_hold_sec:
                        stand_alert_active = True
                else:
                    stand_since = None

                if stand_alert_active:
                    cv2.putText(
                        frame,
                        f"ALERT: HOC SINH DUNG DAY / ROI CHO ({len(standing_items)})",
                        (20, 38),
                        cv2.FONT_HERSHEY_SIMPLEX,
                        0.72,
                        (0, 0, 255),
                        2,
                    )
                    if (now - last_stand_alert_ts) >= alert_cooldown_sec:
                        last_stand_alert_ts = now
                        alert_seq += 1
                        snap_file = self.alert_dir / f"{camera_id}_STAND_{alert_seq}_{int(now)}.jpg"
                        cv2.imwrite(str(snap_file), frame)
                        payload = {
                            "cameraId": camera_id,
                            "type": "STUDENT_STAND_UP",
                            "message": "Cảnh báo học sinh ra khỏi chỗ",
                            "standCount": len(standing_items),
                            "insideCount": seated_inside_count,
                            "outsideCount": len(outside_items),
                            "snapshotPath": str(snap_file),
                            "timestamp": now,
                        }
                        if on_alert:
                            on_alert(payload)

                # 2. Kiểm tra sự kiện nằm ngoài vùng ROI
                roi_alert_active = False
                if detect_out_of_roi and len(outside_items) > 0:
                    if out_of_roi_since is None:
                        out_of_roi_since = now
                    elif (now - out_of_roi_since) >= alert_hold_sec:
                        roi_alert_active = True
                else:
                    out_of_roi_since = None

                if roi_alert_active:
                    y_banner = 72 if stand_alert_active else 38
                    cv2.putText(
                        frame,
                        f"ALERT: NGOAI PHAM VI ROI ({len(outside_items)})",
                        (20, y_banner),
                        cv2.FONT_HERSHEY_SIMPLEX,
                        0.72,
                        (0, 140, 255),
                        2,
                    )
                    if (now - last_roi_alert_ts) >= alert_cooldown_sec:
                        last_roi_alert_ts = now
                        alert_seq += 1
                        snap_file = self.alert_dir / f"{camera_id}_ROI_{alert_seq}_{int(now)}.jpg"
                        cv2.imwrite(str(snap_file), frame)
                        payload = {
                            "cameraId": camera_id,
                            "type": "OUT_OF_ROI",
                            "message": "Cảnh báo học sinh ra khỏi vùng ROI",
                            "outsideCount": len(outside_items),
                            "insideCount": seated_inside_count,
                            "standCount": len(standing_items),
                            "snapshotPath": str(snap_file),
                            "snapshotBase64": self._encode_jpeg_base64(frame),
                            "timestamp": now,
                        }
                        if on_alert:
                            on_alert(payload)

                hud_text = (
                    f"{camera_id} | Ngoi: {seated_inside_count} | "
                    f"Dung day: {len(standing_items)} | Ngoai ROI: {len(outside_items)}"
                )
                cv2.putText(
                    frame,
                    hud_text,
                    (20, h - 18),
                    cv2.FONT_HERSHEY_SIMPLEX,
                    0.58,
                    (255, 255, 255),
                    2,
                )

                if on_frame:
                    on_frame(camera_id, frame, {
                        "insideCount": seated_inside_count,
                        "standCount": len(standing_items),
                        "outsideCount": len(outside_items),
                        "alertActive": stand_alert_active or roi_alert_active,
                    })
        finally:
            cap.release()


def parse_args():
    parser = argparse.ArgumentParser(description="RoomSync YOLOv8 Classroom Video Worker")
    parser.add_argument("--model", default="yolov8n.pt")
    parser.add_argument("--camera-id", default="CAM-101")
    parser.add_argument("--video-path", default=r"D:\KHKT_CAM_GIAMSAT\static\video\videotest1.mp4")
    parser.add_argument("--roi-json", default="")
    parser.add_argument("--hold-sec", type=float, default=2.0)
    parser.add_argument("--cooldown-sec", type=float, default=5.0)
    parser.add_argument("--no-loop", action="store_true")
    parser.add_argument("--no-stand-up", action="store_true")
    parser.add_argument("--no-out-of-roi", action="store_true")
    return parser.parse_args()


if __name__ == "__main__":
    args = parse_args()
    model = YOLO(args.model)
    processor = CameraVideoProcessor(model=model)

    default_roi = [
        {"x": 0.12, "y": 0.22},
        {"x": 0.88, "y": 0.22},
        {"x": 0.95, "y": 0.92},
        {"x": 0.05, "y": 0.92},
    ]

    roi_poly = default_roi
    if args.roi_json:
        try:
            parsed = json.loads(args.roi_json)
            if isinstance(parsed, list) and len(parsed) >= 3:
                roi_poly = parsed
        except json.JSONDecodeError:
            pass

    def handle_alert(ev: dict):
        out = {"event": "alert", **ev}
        print(json.dumps(out, ensure_ascii=False), flush=True)
        post_alert_to_ui(out)

    def handle_frame(cam_id: str, _frame, stats: dict):
        _ = (cam_id, stats)

    processor.process_stream(
        camera_id=args.camera_id,
        video_path=args.video_path,
        roi_polygon=roi_poly,
        loop=not args.no_loop,
        alert_hold_sec=args.hold_sec,
        alert_cooldown_sec=args.cooldown_sec,
        detect_stand_up=not args.no_stand_up,
        detect_out_of_roi=not args.no_out_of_roi,
        on_frame=handle_frame,
        on_alert=handle_alert,
    )