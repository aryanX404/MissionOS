import { httpError } from "../middlewares/errorMiddleware.js";

// Find a document by id that belongs to the logged-in user, or throw 404.
// Checking `user` here stops anyone from reading another user's data by
// guessing an id.
const findOwned = async (Model, id, userId) => {
  const doc = await Model.findOne({ _id: id, user: userId });
  if (!doc) throw httpError(404, `${Model.modelName} not found.`);
  return doc;
};

export default findOwned;
