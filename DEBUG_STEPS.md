# Debug Steps for Frontend Issues

## Issue
- Can't click "Run Pipeline" button
- Can't click Settings button
- UI appears but is not interactive  

## Likely Cause
VS Code Simple Browser has limited JavaScript support and may not work with React 19 + Next.js App Router.

---

## Solution: Use a Regular Browser

### Step 1: Open in Chrome/Edge/Firefox

Instead of Simple Browser, open the frontend in your regular browser:

```
http://localhost:3000
```

Press `Ctrl+Shift+I` (or `F12`) to open Developer Tools.

### Step 2: Check Browser Console

Look for JavaScript errors in the Console tab:

**Common errors to look for:**
- ❌ Hydration mismatch
- ❌ Module not found
- ❌ WebSocket connection failed  
- ❌ CORS errors
- ❌ React render errors

### Step 3: Test Interactivity

1. **Click the Settings button** (gear icon in top-right)
   - Should open settings sidebar
   - If it doesn't, check console for errors

2. **Type a prompt** (e.g., "hello") and click "Run Pipeline"
   - Should trigger WebSocket connection
   - Check Network tab → WS (WebSocket) section

3. **Check Network Tab**
   - Look for failed requests
   - Check if API calls to `http://localhost:8000` are working

---

## Quick Test Commands

### Test 1: Verify Frontend is Serving Pages
```powershell
Invoke-WebRequest http://localhost:3000 | Select-Object StatusCode
```
✅ Expected: `StatusCode: 200`

### Test 2: Verify Backend API is Accessible from Browser
Open in browser:
```
http://localhost:8000/api/v1/health
```
✅ Expected: `{"status":"ok","version":"0.1.0","environment":"development"}`

### Test 3: Check WebSocket Endpoint
Open Browser Console and run:
```javascript
const ws = new WebSocket('ws://localhost:8000/api/v1/ws/pipeline');
ws.onopen = () => console.log('✅ WebSocket connected');
ws.onerror = (e) => console.error('❌ WebSocket error:', e);
ws.onclose = (e) => console.log('WebSocket closed:', e.code, e.reason);
```

---

## If Running in Chrome/Edge Still Has Issues

### Check 1: React DevTools

Install React Developer Tools extension:
- [Chrome](https://chrome.google.com/webstore/detail/react-developer-tools/fmkadmapgofadopljbjfkapdkoienihi)
- [Edge](https://microsoftedge.microsoft.com/addons/detail/react-developer-tools/gpphkfbcpidddadnkolkpfckpihlkkil)

Then check:
1. Open React DevTools
2. Look for component errors
3. Check if components are rendering

### Check 2: Hard Refresh

Clear cache and hard refresh:
- **Windows**: `Ctrl+Shift+R` or `Ctrl+F5`
- **Mac**: `Cmd+Shift+R`

### Check 3: Clear localStorage

Open Console and run:
```javascript
localStorage.clear();
location.reload();
```

### Check 4: Check for Hydration Errors

Look in Console for messages like:
```
Warning: Text content did not match. Server: "..." Client: "..."
Warning: An error occurred during hydration...
```

If you see these, there's a server/client mismatch.

---

## Expected Working Behavior

### Settings Panel
1. Click gear icon → sidebar opens on right
2. Shows API Key inputs (OpenAI, Google, Anthropic)
3. Shows model selection checkboxes
4. Shows debate configuration sliders

### Run Pipeline Button
1. Type prompt in text area
2. Button should be **enabled** (not grayed out)
3. Click "Run Pipeline" → button shows spinning animation
4. Status: "Processing..."
5. Pipeline steps appear with progress indicators

### After Adding API Keys
1. Open Settings (gear icon)
2. Paste at least one API key (OpenAI, Google, or Anthropic)
3. Close settings
4. Type prompt and click "Run Pipeline"
5. Should start streaming response from backend

---

## If Nothing Works

### Nuclear Option: Rebuild Frontend

```powershell
cd "c:\MY_FOLDER\Projects\Multi-RAG AI Pipeline\frontend"

# Clear everything
Remove-Item -Recurse -Force .next, node_modules
Remove-Item -Force package-lock.json

# Reinstall
npm install

# Rebuild
npm run build

# Start fresh
npm run dev
```

---

## Still Having Issues?

### Check Backend Logs

The backend terminal should show:
```
INFO:     127.0.0.1:xxxx - "GET /api/v1/health HTTP/1.1" 200 OK
```  

When you click "Run Pipeline", you should see:
```
INFO:     127.0.0.1:xxxx - "WebSocket /api/v1/ws/pipeline" [accepted]
INFO:     connection open
```

### Enable Verbose Logging

In backend `.env`, add:
```
LOG_LEVEL=DEBUG
```

Restart backend to see detailed logs.

---

## Contact/Report

If issues persist after trying in regular browser:

1. Screenshot of browser console (with errors visible)
2. Screenshot of Network tab (with failed requests highlighted)
3. Backend terminal logs
4. Node version: `node --version`
5. Python version: `python --version`
