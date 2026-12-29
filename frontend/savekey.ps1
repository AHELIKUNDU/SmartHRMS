$k = "$(Get-Clipboard)".Trim()
if ($k -notmatch '^AIza[\w-]{35}$') { "NOT SAVED: the clipboard does not hold a Google API key"; return }
Set-Content .env.local "VITE_GOOGLE_MAPS_KEY=$k" -Encoding ascii
"Saved. Length: $($k.Length)"
