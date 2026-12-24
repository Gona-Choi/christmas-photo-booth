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

**1. Buttons were covered or cut off on phones**

It looked fine on a computer, but on my iPhone the buttons covered the text on the home screen, the gallery buttons were off the screen, and the photo / video switch seemed to do nothing.

- **Cause:** all three came from layouts made for tall screens. The home buttons and footer used `position: absolute`. The gallery photo had a fixed height of `100dvh - 140px`, but on phones the buttons wrap and need more than 140px. On the finished screen, the buttons took all the space and the preview shrank to almost nothing, so the switch worked but nobody could see it.
- **Fix:** put the footer back in the page flow, let the photo shrink instead of the buttons, gave the preview its own height, and let long pages scroll.

**2. Brightness looked weak with the Soft effect**

- **Cause:** brightness ran before the effect. Soft lowers contrast, so it reduced the brightness change too, and bright areas were cut to pure white.
- **Fix:** effects run first, then brightness. I also replaced the simple multiply with a curve that keeps detail in bright areas.

**3. A thin white line next to the photos in one frame**

- **Cause:** not a code bug. Reading the pixel values showed a light line, about 6px wide, inside the frame PNG itself.
- **Fix:** repainted only those pixels. The service worker serves images from its cache first, so I also added `?v=2` to the file URL. Without it, returning visitors would still get the old image.

## Run it

```bash
npm install
npm run dev
```

Add `?demo` to the URL to use a fake camera.

QR downloads and the phone remote need Supabase. Add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` to `.env.local`, then run `supabase/setup.sql`. The cleanup job also needs `SUPABASE_SERVICE_ROLE_KEY` and `CRON_SECRET` in Vercel.

## Credits

Design, frames (made in Canva) and product decisions by **Gona**. Code written with help from Claude Code (AI).

© 2026 Gona. Made with 🧡 for HC.
