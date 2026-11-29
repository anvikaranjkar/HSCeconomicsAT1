# Indonesia HSC Economics

Open `index.html` to revise locally. The Revision notes and Diagram lessons pages are linked on the home screen. Keep the entire `diagrams/` directory with the other extracted files.

## Deploy on Vercel

1. Extract the ZIP. Upload the extracted files to the branch Vercel deploys from. `index.html` and `vercel.json` should be side by side at the top level of that branch.
2. In Vercel, open **Project Settings → Build and Deployment**. Set **Root Directory** to the folder that contains both files. Leave it at the repository root if both files are at the top level. The included configuration selects the **Other** preset, skips installation and build, and serves that directory.
3. After the new commit deploys, open **Deployments → newest Ready deployment → Visit**. Open the hostname directly to reach the homepage.

If you still see a 404, check that the newest deployment shows your new Git commit and that its **Output** tab lists `index.html`. Record the latest deployment URL so you can check the exact host and path.

[Vercel’s 404 troubleshooting guide](https://vercel.com/kb/guide/why-is-my-deployed-project-giving-404)
