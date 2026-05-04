Front-end Architecture Logic:
+--------------------------------------------------+
|                 Client                           |
+--------------------------------------------------+
                    |
                    v
+--------------------------------------------------+
|               StockIdentifier                    |
|               (Lit Component)                    |
+--------------------------------------------------+
|                                                  |
|  File Upload Handler                             |
|  Date Filter Logic                               |
|  Stock Selection Logic                           |
|  CSV Parsing Logic                               |
|  Search & Aggregation Logic                      |
|  Chart Preparation Logic                         |
|                                                  |
+--------------------------------------------------+
        |                        |
        |                        |
        v                        v
+------------------+   +--------------------------+
|  Table Renderer  |   |  Frappe Charts Renderer |
+------------------+   +--------------------------+

Technology stacks:

Vite
LitElement
Frappe Charts
Javascript
CSS
Docker




