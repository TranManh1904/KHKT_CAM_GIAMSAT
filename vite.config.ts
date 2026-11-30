import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { spawn, type ChildProcess } from 'child_process';
import fs from 'fs';
import path from 'path';
import { defineConfig, type Plugin } from 'vite';

function aiAlertsBridgePlugin(): Plugin {
  const queue: Array<Record<string, unknown>> = [];
  const workers = new Map<string, ChildProcess>();

  const defaultScriptPath = 'D:\\KHKT_CAM_GIAMSAT\\nhan_dien_ai_video.py';
  const defaultVideoPath = 'D:\\KHKT_CAM_GIAMSAT\\static\\video\\videotest3.mp4';

  const stopWorker = (cameraId: string) => {
    const existing = workers.get(cameraId);
    if (!existing) return;
    try {
      if (process.platform === 'win32' && existing.pid) {
        spawn('taskkill', ['/PID', String(existing.pid), '/T', '/F'], {
          stdio: 'ignore',
          windowsHide: true,
        });
      } else {
        existing.kill('SIGTERM');
      }
    } catch {
      // Bỏ qua nếu tiến trình đã tự kết thúc
    }
    workers.delete(cameraId);
  };

  const startWorker = (opts: {
    cameraId: string;
    videoPath?: string;
    holdSec?: number;
    openCmdWindow?: boolean;
  }) => {
    const cameraId = (opts.cameraId || 'CAM-101').trim();
    const videoPath = (opts.videoPath || defaultVideoPath).trim();
    const holdSec = Number.isFinite(opts.holdSec) ? Number(opts.holdSec) : 1.0;

    stopWorker(cameraId);

    const args = [
      defaultScriptPath,
      '--camera-id',
      cameraId,
      '--video-path',
      videoPath,
      '--hold-sec',
      String(holdSec),
    ];

    if (process.platform === 'win32' && opts.openCmdWindow !== false) {
      const tmpDir = path.resolve(__dirname, '.ai-workers');
      fs.mkdirSync(tmpDir, { recursive: true });
      const batPath = path.join(tmpDir, `run_${cameraId}.cmd`);
      const batContent = [
        '@echo off',
        `title AI-${cameraId}`,
        `python "${defaultScriptPath}" --camera-id "${cameraId}" --video-path "${videoPath}" --hold-sec ${holdSec}`,
        'pause',
      ].join('\r\n');

      fs.writeFileSync(batPath, batContent, 'utf8');

      const child = spawn('cmd.exe', ['/c', 'start', `"AI-${cameraId}"`, 'cmd.exe', '/k', `"${batPath}"`], {
        detached: true,
        stdio: 'ignore',
        windowsHide: false,
        shell: true,
      });
      child.unref();
      workers.set(cameraId, child);
      return;
    }

    const child = spawn('python', args, {
      stdio: 'ignore',
      windowsHide: true,
    });
    child.unref();
    workers.set(cameraId, child);
  };

  return {
    name: 'ai-alerts-bridge',
    configureServer(server) {
      server.middlewares.use('/api/ai-alerts', (req, res, next) => {
        if (req.method === 'POST') {
          let body = '';
          req.on('data', (chunk) => {
            body += chunk.toString();
          });
          req.on('end', () => {
            try {
              const parsed = JSON.parse(body);
              const items = Array.isArray(parsed) ? parsed : [parsed];
              for (const item of items) {
                queue.push({
                  ...item,
                  _seq: Date.now() + Math.random(),
                });
              }
              res.statusCode = 200;
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ ok: true, queued: items.length }));
            } catch {
              res.statusCode = 400;
              res.end(JSON.stringify({ ok: false, error: 'Invalid JSON' }));
            }
          });
          return;
        }

        if (req.method === 'GET') {
          const drained = queue.splice(0, queue.length);
          res.statusCode = 200;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ ok: true, alerts: drained }));
          return;
        }

        next();
      });

      server.middlewares.use('/api/ai-worker', (req, res, next) => {
        if (req.method !== 'POST') {
          next();
          return;
        }

        let body = '';
        req.on('data', (chunk) => {
          body += chunk.toString();
        });
        req.on('end', () => {
          try {
            const payload = body ? JSON.parse(body) : {};
            const urlPath = req.url || '';

            if (urlPath.includes('stop')) {
              const cameraId = String(payload.cameraId || 'CAM-101');
              if (cameraId === 'all') {
                for (const key of Array.from(workers.keys())) {
                  stopWorker(key);
                }
              } else {
                stopWorker(cameraId);
              }
              res.statusCode = 200;
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ ok: true, action: 'stop', cameraId }));
              return;
            }

            startWorker({
              cameraId: String(payload.cameraId || 'CAM-101'),
              videoPath: payload.videoPath ? String(payload.videoPath) : undefined,
              holdSec: typeof payload.holdSec === 'number' ? payload.holdSec : 1.0,
              openCmdWindow: payload.openCmdWindow !== false,
            });

            res.statusCode = 200;
            res.setHeader('Content-Type', 'application/json');
            res.end(
              JSON.stringify({
                ok: true,
                action: 'start',
                cameraId: String(payload.cameraId || 'CAM-101'),
              }),
            );
          } catch {
            res.statusCode = 400;
            res.end(JSON.stringify({ ok: false, error: 'Invalid JSON' }));
          }
        });
      });
    },
  };
}

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      aiAlertsBridgePlugin(),
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, { recursive: true, force: true });
          }
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      hmr: process.env.DISABLE_HMR !== 'true',
      watch:
        process.env.DISABLE_HMR === 'true'
          ? null
          : {
              ignored: ['**/static/video/**', '**/*.mp4', '**/*.avi', '**/*.mov', '**/*.mkv'],
            },
    },
  };
});