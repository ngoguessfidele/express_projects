const express = require("express");
const bodyParser = require("body-parser");

const v1WorkoutRouter = require("./v1/routes/workoutRoutes");
const v1UserRouter = require("./v1/routes/userRoutes");


const app = express();
const PORT = process.env.PORT || 3000;

// app.get("/", (req, res) => {
//     res.send("<h1>It's Working!</h1>");
// });
// app.use(bodyParser.json());
app.use(express.json())

app.use("/api/workouts", v1WorkoutRouter);
app.use("/api/users", v1UserRouter);

app.listen(PORT, () => {
    console.log(`API is listening on port ${PORT}`);
});