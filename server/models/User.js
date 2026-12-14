import mongoose from "mongoose";

const userSchema = new mongoose.Schema(
    {
        name: {
            type: String,
            required: true,
            trim: true,
        },

        email: {
            type: String,
            required: true,
            unique: true,
            lowercase: true,
            trim: true,
        },

        password: {
            type: String,
            required: true,
        },

        isSetupCompleted: {
            type: Boolean,
            default: false,
        },

        // Chosen in the setup wizard; also editable in Settings.
        focusAreas: [{ type: String }],

        // Finance preferences
        currency: {
            type: String,
            default: "INR",
        },

        monthlyBudget: {
            type: Number,
            default: 0,
        },
    },
    {
        timestamps: true,
    }
);

// Never send the password hash to the client.
userSchema.methods.toPublic = function () {
    return {
        id: this._id,
        name: this.name,
        email: this.email,
        isSetupCompleted: this.isSetupCompleted,
        focusAreas: this.focusAreas,
        currency: this.currency,
        monthlyBudget: this.monthlyBudget,
        createdAt: this.createdAt,
    };
};

const User = mongoose.model("User", userSchema);

export default User;
