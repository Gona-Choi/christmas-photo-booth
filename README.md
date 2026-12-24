# 🎄 Christmas Photo Booth

A photo booth that runs in the browser. Guests take photos, put them in Christmas frames I designed, edit them, and save or print them. No app to install and no sign-up.

**Try it:** [christmas-booth-alpha.vercel.app/en](https://christmas-booth-alpha.vercel.app/en)

<p>
  <img src="docs/images/home.png" alt="Home screen" width="49%" />
  <img src="docs/images/camera.png" alt="The vintage booth shooting screen" width="49%" />
</p>

![My frames](docs/images/frames.jpg)

## Features

- **Shoot:** 6 photos with a countdown and a pose idea for each one. Pick the best for a 3 or 4 photo strip.
- **Edit:** move, zoom and swap photos. Soft, Cool, Film, B&W and Brightness each have a slider and can be mixed. Hold **Compare** to see the original.
- **Edit again later:** open a finished strip from the gallery, then save it as new or overwrite it.
- **Video:** the countdown clips become a short silent video inside the same frame.
- **Print:** save a 4×6 file with two strips side by side, ready to cut.
- **Share:** a QR code sends the photo and video to a phone. A party album shows all shared photos. Both last 24 hours.
- **Phone remote:** a second phone works as the shutter button.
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
| Hosting, cleanup job, analytics | Vercel |

**One renderer for everything.** `renderFrame()` in [`render.ts`](src/lib/render.ts) draws the frame previews, the editor, the saved image and the video. They always match because they share the same code.

**Photos stay on the device.** Photos, clips and finished strips are saved as Blobs in IndexedDB. Nothing is uploaded until someone opens a QR code.

**Edits are saved as settings.** Each strip keeps its photo positions, zoom, effect levels and brightness as well as the final image. This is why it can be opened and changed again without losing quality.

**Effects work on pixels.** Each effect is blended by its slider value. Brightness is applied last, as a curve, so faces get brighter but white walls keep their detail. See [`effects.ts`](src/lib/effects.ts).

**Shared files expire in two steps.** A Supabase row level security policy blocks reading after 24 hours, and a daily Vercel cron job deletes the old files.

## Bugs found and fixed

Most of these came from using the app on my own iPhone, not from desktop testing.

**1. Buttons covered the text on phones**
- **Cause:** the language button, remote button and footer used `position: absolute`, so they sat on top of the card on short screens.
- **Fix:** kept space for the top buttons, put the footer back in the normal page flow, and let the page scroll when it is too tall.

**2. Could not reach the buttons under a photo in the gallery**
- **Cause:** the photo height was fixed at `100dvh - 140px`. On phones the buttons wrap to more rows and need more than 140px, so they were pushed off the screen.
- **Fix:** made the photo the flexible part of the layout. It shrinks to fit and the buttons always keep their space.

**3. The photo / video switch did nothing**
- **Cause:** the switch worked, but the preview it controls had shrunk to almost zero height because the buttons below took all the space.
- **Fix:** gave the preview its own height on phones and moved the switch right under it.

**4. Brightness looked weak with the Soft effect**
- **Cause:** brightness ran before the effect. Soft lowers contrast, so it reduced the brightness change too, and bright areas were cut to pure white.
- **Fix:** changed the order to effects first, then brightness, and replaced the simple multiply with a curve.

**5. A thin white line next to the photos in one frame**
- **Cause:** not a code bug. Reading the pixel values showed a light line, about 6px wide, inside the frame PNG itself.
- **Fix:** repainted only those pixels. The service worker serves images from its cache first, so I also added `?v=2` to the file URL. Without it, returning visitors would still get the old image.

**6. An edited photo could get the old QR link**
- **Cause:** if a strip was overwritten while its first version was still uploading, the finished upload would save a link to the old photo. This was caught while reviewing the edit feature, before release.
- **Fix:** each edit has a timestamp. The link is saved only if the strip has not changed since the upload started.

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
