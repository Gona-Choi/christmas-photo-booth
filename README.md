# 🎄 Christmas Photo Booth

A photo booth that runs in the browser. Guests take photos, put them in Christmas frames I designed, edit them, and save or print them. No app to install and no sign-up.

**Try it:** [christmas-booth-alpha.vercel.app/en](https://christmas-booth-alpha.vercel.app/en)

<p>
  <img src="docs/images/home.png" alt="Home screen" width="49%" />
  <img src="docs/images/camera.png" alt="The vintage booth shooting screen" width="49%" />
</p>

![My frames](docs/images/frames.jpg)

<p>
  <img src="docs/images/phone-edit.png" alt="Editing a strip with brightness and effect sliders" width="32%" />
  <img src="docs/images/phone-done.png" alt="Finished screen with the photo and video preview" width="32%" />
  <img src="docs/images/phone-gallery.png" alt="Opening a finished strip from the gallery" width="32%" />
</p>

## Features

- **Shoot:** 6 photos with a countdown and a pose idea for each one. Pick the best for a 3 or 4 photo strip.
- **Edit:** move, zoom and swap photos. Soft, Cool, Film, B&W and Brightness each have a slider and can be mixed. Hold **Compare** to see the original.
- **Edit again later:** open a finished strip from the gallery, then save it as new or overwrite it.
- **Video:** the countdown clips become a short silent video inside the same frame.
- **Print:** save a 4×6 file with two strips side by side, ready to cut.
- **Share:** a QR code sends the photo and video to a phone. A party album shows all shared photos. Both last 24 hours.
- **Remote shutter:** use a second phone (scan a QR code to pair) or a Bluetooth remote. It takes the photo right away, without waiting for the countdown.
- **Group 3×3 grid:** mix photos from different people in one picture.
- Korean and English, on phones, tablets and computers.

## How it works

| Part | Built with |
|---|---|
| UI | React 19, TypeScript, Vite |
| Photos, frames, effects | Canvas 2D |
| Clips and video | MediaRecorder, `canvas.captureStream()` |
| Storage on the device | IndexedDB (`idb`) |
| QR downloads, album | Supabase Storage |
| Phone remote | Supabase Realtime |
| Bluetooth remote | Keyboard events (remotes act like a keyboard) |
| Hosting, cleanup job, analytics | Vercel |

**One renderer for everything.** `renderFrame()` in [`render.ts`](src/lib/render.ts) draws the frame previews, the editor, the saved image and the video. They always match because they share the same code.

**Photos stay on the device.** Photos, clips and finished strips are saved as Blobs in IndexedDB. Nothing is uploaded until someone opens a QR code.

**Edits are saved as settings.** Each strip keeps its photo positions, zoom, effect levels and brightness as well as the final image. This is why it can be opened and changed again without losing quality.

**Effects work on pixels.** Each effect is blended by its slider value. Brightness is applied last, as a curve, so faces get brighter but white walls keep their detail. See [`effects.ts`](src/lib/effects.ts).

**Shared files expire in two steps.** A Supabase row level security policy blocks reading after 24 hours, and a daily Vercel cron job deletes the old files.

## Bugs found and fixed

**1. Buttons covered or cut off on phones**
- **Cause:** fixed heights and `position: absolute` left no room on small screens.
- **Fix:** the photo now shrinks to fit, the buttons keep their space, and long pages scroll.

**2. Photo effects did not work together**
- **Cause:** only one effect could be used at a time, always at full strength. Brightness ran before it, so Soft lowered the contrast and hid the change.
- **Fix:** rebuilt it as a pipeline in [`effects.ts`](src/lib/effects.ts). Every effect has its own slider and they can be mixed. They always run in the same order, with brightness last as a curve, so bright areas keep their detail.

**3. Race condition: an edited photo could get the old QR link**
- **Cause:** uploading is async. If a strip was overwritten during an upload, the finished upload saved a link to the old photo.
- **Fix:** each edit gets a timestamp (`editedAt`). The link is saved only if it still matches, and duplicate uploads share one Promise. See [`QrSheet.tsx`](src/screens/QrSheet.tsx). Caught in code review, before release.

## Credits

Design, frames (made in Canva) and product decisions by **Gona**. Code written with help from Claude Code (AI).

© 2026 Gona. Made with 🧡 for HC.
