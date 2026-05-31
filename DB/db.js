import mongoose from "mongoose";

const connectDB = async () => {
  try {
    await mongoose.connect(
      "mongodb+srv://adparas1_db_user:Paras%401162@cluster0.w2tovns.mongodb.net/testDB"
    );

    console.log("MongoDB Connected Successfully ");
  } catch (err) {
    console.log("DB Connection Failed ", err);
  }
};

export default connectDB;