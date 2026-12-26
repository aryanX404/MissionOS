import mongoose from "mongoose";

const connectDB = async () => {

    try {

        // Called once at startup. Keep a few connections open so parallel
        // queries don't wait for new TLS handshakes to the cluster.
        // On Vercel several copies can run at once, and the free cluster has a
        // connection limit, so each copy keeps fewer and drops idle ones.
        const pool = process.env.VERCEL
            ? { minPoolSize: 0, maxPoolSize: 10, maxIdleTimeMS: 60000 }
            : { minPoolSize: 10 };
        await mongoose.connect(process.env.MONGO_URI, pool);

        console.log("MongoDB DATABASE Connected");

    } catch (error) {

        console.error("Database Connection Error");

        console.error(error.message);

        process.exit(1);

    }
};

export default connectDB;