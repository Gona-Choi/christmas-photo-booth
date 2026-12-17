# 🎄 Christmas Photo Booth

A photo booth web app I made for Christmas party.
Set up an iPad or a phone, and guests take photo strips, put them in Christmas frames, and save them to their phones with a QR code.

**Try it:** [christmas-booth-alpha.vercel.app/en](https://christmas-booth-alpha.vercel.app/en)

<p>
  <img src="docs/images/home.png" alt="Home screen" width="49%" />
  <img src="docs/images/camera.png" alt="The vintage booth shooting screen" width="49%" />
</p>

## Features

- **Photo strips:** 6 shots with a countdown, then pick your favorites for a 3 or 4 photo strip.
- **Pose ideas:** a new pose for every shot, so nobody freezes in front of the camera.
- **Vintage booth screen:** the shooting screen looks like an old photo booth, with a red curtain and a paper poster.
- **Print out:** when you finish, the photo slides out of a slot like a real booth print.
- **Group 3×3 grid:** mix photos from different people into one picture.
- **QR download:** save the photo and a short video to your phone (kept for 24 hours).
- **Party album:** one QR code shows everyone's photos.
- **Phone remote:** a second phone becomes the shutter button and shoots right away.
- **Your own photos:** add pictures from the photo library.

## Design

I used AI to help write the code, but I designed the look myself.
The first version had frames drawn by AI. I redesigned every frame in **Canva**, and the app now uses my design.

![My frames](docs/images/frames.jpg)

## What I decided and changed

- Designed all frames and the home screen title in Canva.
- Added the print out moment at the end, while the video is made in the background.
- Added a note that photos stay only on the device, and QR links last 24 hours.
- Made the phone remote take the photo right away instead of waiting 5 seconds.
- Made "Back" during a shoot discard the photos and go home.
- Designed the link preview card and added my copyright line.

## Built with

React, TypeScript, Vite, HTML Canvas, IndexedDB, Supabase (storage and realtime), and Vercel.

```bash
npm install
npm run dev
```

For QR downloads and the phone remote, add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` to `.env.local` and run `supabase/setup.sql`.

## Credits

Design and product decisions by **Gona**. Code written with help from Claude Code (AI).

© 2026 Gona. Made with 🧡 for HC.
