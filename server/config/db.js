import mongoose from "mongoose";

const connectDB = async () => {

    try {

        // Called once at startup. Keep a few connections open so parallel
        // queries don't wait for new TLS handshakes to the cluster.
        await mongoose.connect(process.env.MONGO_URI, { minPoolSize: 10 });

        console.log("MongoDB DATABASE Connected");

    } catch (error) {

        console.error("Database Connection Error");

        console.error(error.message);

        process.exit(1);

    }
};

export default connectDB;