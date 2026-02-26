// In src/services/workoutServices.js
const { v4: uuid } = require("uuid");
const User = require("../database/User");

const getAllUsers = () => {
  const allWorkouts = User.getAllUsers();
  return allWorkouts;
};

const getOneUser = (userId) => {
  const user = User.getOneUser(userId);
  return user;
};

const createNewUser = (newUser) => {
  const userToInsert = {
    ...newUser,
    id: uuid(),
    createdAt: new Date().toLocaleString("en-US", { timeZone: "UTC" }),
    updatedAt: new Date().toLocaleString("en-US", { timeZone: "UTC" }),
  };
  const createdUser = User.createNewUser(userToInsert);
  return createdUser;
};

const updatedOneUser = (userId, changes) => {
  const updatedUser = User.updatedOneUser(userId, changes);
  return updatedUser;
};

const deleteOneUser = (userId) => {
  User.deleteOneUser(userId);
};

module.exports = {
  getAllUsers,
  getOneUser,
  createNewUser,
  updatedOneUser,
  deleteOneUser,
};