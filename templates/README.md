# A small cloud launch kit

You can use the starter files without a service account. Extract the folder first.

## Check a static site before publishing

Open `site/index.html` to see a two-page sample. Edit the pages and try the folder checker before you upload. Use your own output folder when you are ready.

```sh
python3 check-site.py site --base /demo/
```

Change `/demo/` to the actual path. The sample has a noindex directive on purpose. Remove it only on pages you want indexed once you have replaced the sample text. The checker reads files locally. It cannot test a live server.

## Try a redirect without making it permanent

`redirects.txt` contains a temporary 302 for a fictional old path. On a test deployment, change the paths, then copy the file into the site's published folder as `_redirects`. Merge it with any existing file. Check that the old URL lands on the right page and the new URL loads by itself. Keep a copy of your earlier rules to undo the change. Use a permanent redirect only when the destination is final.

Read your host's [Cloudflare Pages](https://developers.cloudflare.com/pages/configuration/redirects/) or [Netlify](https://docs.netlify.com/manage/routing/redirects/overview/) instructions before publishing. Routes handled by server functions or files that already exist can behave differently.

## Find the change in two cloud bills

Copy `costs.csv`. Enter one row per service, with the previous and current costs side by side in the same currency. Keep the header exactly as given. Use a negative number for a credit. Remove account and customer data. Check duplicated rows before accepting the total.

```sh
python3 compare.py costs.csv
```

## Finish with a usable handover

Fill in `handoff.md` after the test. Record what you verified, the version and how to undo the change. Leave out credentials, access links and confidential notes.
