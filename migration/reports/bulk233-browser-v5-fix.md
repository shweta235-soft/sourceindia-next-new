# BULK233 v5 browser startup fix

No modifications to src/, database, or API response behavior. Keeps signed Admin HTTP results (8/8) intact.
The checker retries both installed browsers with a private profile, explicit loopback CDP port and bounded startup polling even after a clean parent process exit.
Headless success is not claimed unless the local CDP endpoint becomes ready and Admin pages are actually visited.
If Windows browser policy blocks headless automation, report remains incomplete and includes local startup diagnostics.