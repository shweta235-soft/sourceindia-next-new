# SourceIndia Next.js project — complete setup and handoff guide

Prepared: 2026-12-21  
Project package: `SourceIndia-Next-Setup.zip`  
Git branch: `codex/sourceindia-qa-closeout-20261221`

This guide covers creating/transferring the project package, preparing a separate MySQL database, installing the app on Windows, and checking the local setup. The project ZIP contains application source and setup files; the database export is a separate private file.

## 1. What is included and what is separate

The project ZIP contains the tracked project source, `package.json` and `package-lock.json`, `.env.example`, QA checklist/evidence, this guide, and six category JPG assets under `public/upload/category/`.

It does not contain `.env.local`, database credentials, `node_modules`, Next.js build output, private QA files, a full MySQL database, or all runtime uploads. The current database dump was exported separately from phpMyAdmin and contains both SQL table definitions and inserted rows. It does not create or select a database by itself.

Keep the SQL dump and `.env.local` private. Do not add either to GitHub or a public ZIP/share link. The database dump may include buyer/seller account information, contact details, and enquiries. Share it only through an approved private channel and only with people authorized to handle that data.

## 2. Requirements

- Windows and PowerShell.
- Node.js **20.9 or newer** and npm. The package currently installs Next.js 16.4.6; Next.js 16 requires Node.js 20.9+. See the [Next.js 16 upgrade guide](https://nextjs.org/docs/app/guides/upgrading/version-16).
- A running MySQL or compatible MariaDB service.
- phpMyAdmin for the GUI export/import steps below.
- Enough disk space for the source, dependencies, and database import.

On the source and destination systems, check versions with:

```powershell
node --version
npm --version
```

## 3. Export the source database with phpMyAdmin

1. Open phpMyAdmin and select the source database, `sourceindia_next`.
2. Open **Export** and choose **Custom** with format **SQL**.
3. Select both the table structure and data for the complete copy. Do not select only structure if the other setup needs the current records.
4. Download the `.sql` file and note where the browser saved it.
5. Confirm the download finished. Keep the file private.

The export used for this setup was about 19.9 MB. A safe content check found `CREATE TABLE` and `INSERT INTO` statements, but no `CREATE DATABASE` or `USE` statement. So create/select the destination database before importing it.

phpMyAdmin's [import/export guide](https://docs.phpmyadmin.net/projects/phpmyadmin-english-united-kingdom/en/latest/import_export.html) explains exporting and importing SQL files. If an import fails because the upload limit or timeout is too low, stop and adjust the local phpMyAdmin/PHP limits or use a locally installed command-line importer; do not edit the dump blindly.

## 4. Extract the project on the destination system

1. Transfer `SourceIndia-Next-Setup.zip` privately.
2. Create a new, empty project folder. Example:

   ```text
   E:\nextjs\sourceindia-next-new-test
   ```

3. Extract the ZIP into that folder. At the folder's top level you should see `package.json`, `package-lock.json`, `.env.example`, and `PROJECT-SETUP-GUIDE.md`.
4. Do not extract over an existing working project.

## 5. Create and import the isolated destination database

1. Start the destination MySQL/MariaDB service and open its phpMyAdmin.
2. Create a new, empty database named `sourceindia_next_test` (or another clearly isolated test name).
3. Select **that new database** in the left sidebar.
4. Open **Import**, choose the source `.sql` file, keep the format as SQL, then run the import.
5. Confirm phpMyAdmin reports success and the expected tables appear under `sourceindia_next_test`.
6. Do not import into or overwrite `sourceindia_next` on the source machine.

Because the dump has no database-selection statements, selecting the correct destination database before import is essential. Keep this test copy isolated from production/shared databases.

## 6. Install project dependencies

Open PowerShell in the new project folder and run:

```powershell
Set-Location E:\nextjs\sourceindia-next-new-test
npm ci
```

`npm ci` uses the lockfile and installs the exact dependency tree. Deprecated-package warnings do not by themselves mean the installation failed. Wait for the PowerShell prompt to return and look for the final package/audit summary.

The tested install reported 78 audit findings (3 low, 36 moderate, 38 high, and 1 critical). Review them with `npm audit` before exposing/deploying the app. Do not run `npm audit fix --force` blindly: it can change dependency versions and break the locked project.

## 7. Create and configure `.env.local`

Create a private environment file from the template:

```powershell
Copy-Item .env.example .env.local
notepad .env.local
```

Use the destination machine's MySQL connection values. For a local server the host/port are commonly `127.0.0.1` and `3306`, but use the values configured on that system:

```dotenv
DB_HOST=127.0.0.1
DB_PORT=3306
DB_USER=your_local_mysql_user
DB_PASSWORD=your_local_mysql_password
DB_NAME=sourceindia_next_test
```

Replace the placeholders locally; never send the password in chat or commit `.env.local`.

Set separate random secrets for `ADMIN_SESSION_SECRET` and `LOCAL_AUTH_JWT_SECRET`. In PowerShell, this generates two different 32-byte random values:

```powershell
$rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
try {
  $a = New-Object byte[] 32
  $b = New-Object byte[] 32
  $rng.GetBytes($a)
  $rng.GetBytes($b)
  "ADMIN_SESSION_SECRET=$([Convert]::ToBase64String($a))"
  "LOCAL_AUTH_JWT_SECRET=$([Convert]::ToBase64String($b))"
} finally {
  $rng.Dispose()
}
```

Paste those two output lines into `.env.local`, replacing the empty values, then save the file. Keep both values private.

The template's `NEXT_PUBLIC_API_BASE_URL` and `NEXT_PUBLIC_ASSET_BASE_URL` point at the configured SourceIndia asset/API host. Review those for the intended environment; do not assume changing `DB_NAME` also changes these URLs. Keep all write switches disabled initially. Many QA write routes additionally require their own matching QA database name, local host, token, and feature flag.

## 8. Start and check the local app

From the new folder:

```powershell
npm run dev
```

If port 3000 is occupied, use:

```powershell
npm run dev -- --port 3001
```

Wait for `Ready` in the terminal, then open the matching local URL, for example `http://localhost:3000` or `http://localhost:3001`. Keep the terminal open while using the site.

Check these items:

- The homepage loads without a Next.js startup error.
- phpMyAdmin shows tables in `sourceindia_next_test`.
- A database-backed page loads and the terminal has no DB connection error.
- Any missing image is investigated separately: the ZIP includes six category JPGs only, not every historic product/user upload referenced by the database.

Homepage load alone confirms the server started; it does not prove every database-backed feature works.

## 9. Optional production-mode check

After the development setup is stable, a local production build can be checked with:

```powershell
npm run build
npm start
```

Do not describe the production build as verified unless these commands complete successfully. Keep the development server stopped before starting the production server on the same port.

## 10. Troubleshooting

### `npm ci` reports deprecated packages or audit findings

These are dependency notices. Confirm whether `npm ci` completed and returned to the prompt. Review audit details before changing packages; avoid `npm audit fix --force` until changes are deliberately reviewed.

### MySQL access denied / connection refused

Check the destination MySQL service, `DB_HOST`, `DB_PORT`, `DB_USER`, and `DB_PASSWORD` in the new folder's `.env.local`. Do not paste credentials into chat. Restart `npm run dev` after editing environment variables.

### The app says a database/table is missing

Confirm the SQL import went into `sourceindia_next_test`, not a different database. Check phpMyAdmin's import result and the table list. Do not drop or overwrite the source database as a troubleshooting shortcut.

### Image returns 404

Only the six category JPGs observed in the local project were included. Other historical uploads referenced in DB rows may need to be transferred separately through an approved private route, or the matching records must use available assets. Never put a database dump or private uploaded files in the public Git repository.

## 11. What to share with the project recipient

- Share `SourceIndia-Next-Setup.zip` for the application source and this guide.
- Share the full `.sql` dump separately, only if the recipient is authorized and via a private, access-controlled channel.
- Do not share `.env.local`, passwords, or generated secrets. The recipient must create their own `.env.local` on their machine.
- Tell the recipient to import the SQL into a newly created isolated database and set that database name in `.env.local`.
- If the recipient only needs schema, request/make a schema-only export instead of sharing the full data dump.

## 12. Setup handoff status

Confirmed from this setup session:

- The ZIP was created from the pushed project branch and checked to exclude `.env.local`, `node_modules`, `.next`, and private QA files.
- Six category JPGs and a setup guide were included in the ZIP.
- On the new folder `E:\nextjs\sourceindia-next-new-test`, `npm ci` completed and installed 532 packages.
- The user reported the app opened at `http://localhost:3000`.

Still verify on the destination copy:

- The SQL import succeeded into `sourceindia_next_test` and tables are visible.
- `.env.local` points at that test database and has separate fresh secrets.
- Database-backed pages work without DB errors.
- `npm run build` succeeds if a production build is needed.
