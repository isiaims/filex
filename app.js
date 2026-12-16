import express from "express";
import "dotenv/config";

const app = express();
app.get("/", (req, res) => {
  res.json({
    message: "Hello",
    client: "filex",
  });
});

const PORT = process.env["NODE_PORT"];

app.listen(PORT, (error) => {
  if (error) throw error;
  console.log(`Listening on port ${PORT}`);
});
