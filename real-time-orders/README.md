# Real-Time Orders Dashboard ⚡

A production-quality real-time order tracking dashboard demonstrating event-driven synchronization. Database changes are automatically captured in MongoDB, streamed to an Express server in real-time, and pushed instantly to all connected clients using Socket.IO, entirely bypassing the need for client-side polling.

---

## 🏗️ Architecture & Data Flow

Below is the event-driven architecture diagram representing the unidirectional push pipeline:

```
      +--------------------+
      |  MongoDB Database  |
      +---------+----------+
                |
                | (MongoDB Change Streams)
                v
      +---------+----------+
      |    Node Backend    | (changeStreamService.js)
      +---------+----------+
                |
                | (WebSockets via Socket.IO)
                v
      +---------+----------+
      |  Connected Clients | (Web Browser App Instance 1, 2, ... N)
      +--------------------+
```

### Unidirectional Real-Time Flow
1. **Client Action:** A user submits the order creation or edit form. This fires a lightweight standard **REST API request** (`POST` / `PUT` / `DELETE`) to the Express Server.
2. **Database Write:** The Express server updates the database document via the Mongoose model.
3. **Change Detection:** The Mongoose Change Stream listener (`changeStreamService.js`), which is watching the collection at the driver level, instantly detects the `insert`, `update`, `replace`, or `delete` event.
4. **WebSocket Broadcast:** The backend extracts the operational type and document payload, formats it, and broadcasts it to all connected sockets using the Socket.IO server.
5. **DOM Synchronization:** All open clients receive the WebSocket event, update their local in-memory array state, and re-render the tables and statistics dynamically with animated transitions.

---

## ⚡ Why MongoDB Change Streams?

Traditionally, real-time data sync was achieved via **Short/Long Polling** or **Database Polling Triggers**. Change Streams offer a modern, highly optimized alternative:

*   **Zero Polling Overhead:** Clients and servers don't flood the network with repetitive HTTP requests checking for state modifications.
*   **Minimal Latency:** Changes are pushed immediately as they occur at the database journal level.
*   **Resource Efficiency:** Uses MongoDB's internal replication oplog, minimizing CPU overhead and database read traffic compared to running recurrent polling queries.
*   **High Scalability:** Enables decoupled horizontal scaling. Multiple backend worker threads can listen to database events directly and coordinate with client pools.
*   **Native Event Filtering:** Watch stages can accept aggregation pipelines to filter and shape changes before transmitting them over the network.

---

## 🛠️ Technology Stack

*   **Backend:** Node.js, Express.js (REST API, routing, middleware), Socket.IO (WebSockets connection pooling)
*   **Database:** MongoDB, Mongoose (Object Document Mapping, Change Stream API)
*   **Frontend:** HTML5 (semantic layout), CSS3 (premium glassmorphic styling, transition effects, dynamic animations), Vanilla JavaScript (state management, event-driven updates)
*   **Logging & Error Handling:** Custom logging utility, centralized Express exception middleware

---

## ⚙️ Environment Variables

Create a `.env` file in the project root directory with the following variables:

```env
PORT=5000
MONGO_URI=mongodb://127.0.0.1:27017/ordersDB
NODE_ENV=development
```

---

## 📋 Pre-requisites: MongoDB Replica Set Setup

MongoDB Change Streams **require** the database to be run as a **Replica Set** (even a single-node replica set is sufficient) or a sharded cluster. If MongoDB runs in standard standalone mode, the Change Stream will fail to initialize.

### Enabling Replica Sets on local Windows (mongod.cfg)

1. Open your MongoDB configuration file (typically located at `C:\Program Files\MongoDB\Server\<version>\bin\mongod.cfg`) in a text editor with administrative privileges.
2. Locate the `#replication:` section, uncomment/add the replica set name configuration:
   ```yaml
   replication:
     replSetName: rs0
   ```
3. Open a Command Prompt (cmd) as Administrator and restart the MongoDB service:
   ```cmd
   net stop MongoDB
   net start MongoDB
   ```
4. Start a MongoDB shell (`mongosh`) and initiate the replica set:
   ```javascript
   rs.initiate()
   ```
5. Verification: The shell prompt will change from `test>` to `rs0 [primary] test>`. Your local MongoDB instance is now ready to support Change Streams!

---

## 🚀 Setup & Installation

Follow these quick commands to spin up the application:

### 1. Clone & Install Dependencies
Navigate to the root project directory:
```bash
# Install node_modules
npm install
```

### 2. Configure Environment variables
Ensure you have created a `.env` file containing your `MONGO_URI` (see [Environment Variables](#-environment-variables)).

### 3. Run the Server
For development with hot-reloading:
```bash
npm run dev
```

For production start:
```bash
npm start
```

### 4. Access the Dashboard
Once the server starts:
*   Open your web browser and navigate to: **`http://localhost:5000`**
*   Alternatively, you can open the frontend file directly: **`frontend/index.html`** (the frontend automatically connects to the backend socket fallback URL at `http://localhost:5000`).

---

## ✨ Key Bonus Features Included

1.  **Modular Code Structure:** Clean division of concerns separating database, routers, models, socket connections, error middlewares, and frontend logic.
2.  **Socket Reconnection Handling:** In-built automatic socket recovery loops. The frontend displays the active attempts (`Reconnecting (x)...`) and shows contextual alerts.
3.  **Connection Status Indicators:** High-contrast glowing dot showing real-time socket connections (Green: Connected, Yellow: Connecting, Red: Disconnected).
4.  **Client Count Tracking:** Real-time counter of total open sessions synced instantly across all active tabs.
5.  **Debounced Table Renders:** Mitigates browser thrashing by buffering DOM updates for 100ms when database changes occur in rapid succession.
6.  **Beautiful Timestamp Formatting:** Displays localized "Just now", "2m ago", "1h ago" time strings dynamically instead of standard ISO stamps.
7.  **Dynamic Statistics Grid:** Displays summary cards of current Pending, Shipped, and Delivered orders inside the local state array.
8.  **Input Validations:** Interactive form validating empty entries, name length, and displaying clear inline error messages.
9.  **Security Sanitization:** Built-in XSS protection escaping user inputs before inserting them into tables.
