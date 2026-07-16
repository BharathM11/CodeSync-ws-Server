const roomUsers = {}; // roomCode => { socket.id: user }

module.exports = function registerSocketHandlers(io, socket) {
  // Log every incoming event
  socket.onAny((event, ...args) => {
    console.log(`📡 Event from ${socket.id}: ${event}`, args[0]);
  });

  // JOIN ROOM
  socket.on("joinRoom", ({ token, roomCode }) => {
    if (!roomCode) return;

    socket.join(roomCode);
    console.log(`🚪 ${socket.id} joined room ${roomCode}`);

    if (!roomUsers[roomCode]) roomUsers[roomCode] = {};

    roomUsers[roomCode][socket.id] = {
      name: `User-${socket.id.slice(0, 4)}`,
      email: socket.id, // change to Firebase email if needed
      lineNumber: 1,
      column: 1,
    };

    // Notify all users in the room
    io.to(roomCode).emit("activeUsersUpdate", {
      type: "join",
      email: socket.id,
      name: roomUsers[roomCode][socket.id].name,
      lineNumber: 1,
      column: 1,
    });
  });

  // CODE UPDATE
  socket.on("codeUpdate", ({ roomCode, code, language }) => {
    socket.to(roomCode).emit("codeUpdate", {
      code,
      language,
    });
  });

  // CURSOR UPDATE
  socket.on("cursorUpdate", ({ roomCode, cursor, language }) => {
    if (!roomUsers[roomCode] || !roomUsers[roomCode][socket.id]) return;

    const user = roomUsers[roomCode][socket.id];
    const [lineNumber, column] = cursor.split(":").map(Number);
    user.lineNumber = lineNumber;
    user.column = column;

    socket.to(roomCode).emit("cursorUpdate", {
      email: user.email,
      cursor: `${lineNumber}:${column}`,
      language,
    });
  });

  // DISCONNECT
  socket.on("disconnect", () => {
    for (const roomCode in roomUsers) {
      if (roomUsers[roomCode][socket.id]) {
        const { email, name } = roomUsers[roomCode][socket.id];
        delete roomUsers[roomCode][socket.id];

        io.to(roomCode).emit("activeUsersUpdate", {
          type: "leave",
          email,
          name,
        });

        console.log(`❌ ${socket.id} left room ${roomCode}`);
      }
    }
  });
};
