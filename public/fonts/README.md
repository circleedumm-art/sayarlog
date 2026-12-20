# Custom Myanmar font files (optional)

SayarLog already loads **Noto Sans Myanmar** from Google Fonts and falls back to
system Myanmar fonts (Padauk, Myanmar Text, Pyidaungsu). To use your own
branded Unicode Myanmar typeface instead, self-host it here:

1. Add woff2 files to this folder, for example:

   ```
   public/fonts/SayarLogMyanmar-Regular.woff2
   public/fonts/SayarLogMyanmar-Medium.woff2
   public/fonts/SayarLogMyanmar-SemiBold.woff2
   ```

2. Uncomment the three `@font-face` blocks named `"SayarLog Myanmar"` near the
   top of `src/index.css`.

The font stacks already list `"SayarLog Myanmar"` before `"Noto Sans Myanmar"`,
so Burmese student names and notes switch to your files as soon as the faces are
active, while Noto stays as a graceful fallback.
