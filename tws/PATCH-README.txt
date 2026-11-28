Copy the files in this folder into your existing tws folder, keeping the same folders (replace when asked):
  tws/server.js
  tws/public/activate.html   (new page: Activate tab)
  tws/public/page.js
  tws/public/rocket.js       (adds the Activate menu item, removes the MARKETS ticker bar)
  tws/public/rocket.css
  tws/public/admin.js        (adds Admin > Licenses)
Then restart the server (stop it, run: npm start) and refresh the browser with Ctrl+F5.
Add  "tradestation": true  to each indicator in tws/products.json so the Customer ID form shows for it.
