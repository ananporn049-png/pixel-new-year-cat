const express = require("express");
const http = require("http");
const path = require("path");
const { Server } = require("socket.io");
const app = express();
const server = http.createServer(app);
const io = new Server(server);
app.use(express.static(path.join(__dirname, "public")));

app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

const rooms = new Map();
const cleanName = s => String(s || "แมว").trim().slice(0, 14) || "แมว";
function roomState(code) {
  if (!rooms.has(code)) rooms.set(code, new Map());
  return rooms.get(code);
}
function sendRoom(code) {
  const players = [...roomState(code).values()];
  io.to(code).emit("players", players);
}
io.on("connection", socket => {
  socket.on("joinRoom", ({code, name, color}) => {
    code = String(code || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6);
    if (code.length !== 6) return socket.emit("roomError", "รหัสห้องต้องมี 6 ตัวอักษร");
    if (socket.data.room) {
      const old = roomState(socket.data.room);
      old.delete(socket.id); socket.leave(socket.data.room); sendRoom(socket.data.room);
    }
    socket.data.room = code;
    socket.data.cat = {id: socket.id, name: cleanName(name), color: /^#[0-9a-f]{6}$/i.test(color) ? color : "#f2a65a", x: 120 + Math.random()*300, y: 300, jumping: false};
    roomState(code).set(socket.id, socket.data.cat);
    socket.join(code); sendRoom(code);
    socket.emit("joined", code);
  });
  socket.on("move", data => {
    const room = socket.data.room, cat = socket.data.cat;
    if (!room || !cat) return;
    cat.x = Math.max(25, Math.min(775, Number(data.x) || cat.x));
    cat.y = 300;
    cat.jumping = !!data.jumping;
    sendRoom(room);
  });
  socket.on("disconnect", () => {
    const room = socket.data.room;
    if (room) { roomState(room).delete(socket.id); sendRoom(room); }
  });
});
server.listen(process.env.PORT || 3000, () => console.log("Game ready on port 3000"));
