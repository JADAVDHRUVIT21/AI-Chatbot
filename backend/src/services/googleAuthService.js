const { OAuth2Client } = require("google-auth-library");

const env = require("../config/env");
const User = require("../models/User");

const googleClient = new OAuth2Client(env.GOOGLE_CLIENT_ID);

const verifyGoogleToken = async (idToken) => {
  try {
    const ticket = await googleClient.verifyIdToken({
      idToken,
      audience: env.GOOGLE_CLIENT_ID,
    });

    const payload = ticket.getPayload();

    if (!payload || !payload.sub || !payload.email) {
      throw new Error("Invalid Google account information");
    }

    if (!payload.email_verified) {
      throw new Error("Google email is not verified");
    }

    return {
      googleId: payload.sub,
      name: payload.name || payload.email.split("@")[0],
      email: payload.email.toLowerCase(),
      avatar: payload.picture || "",
      isEmailVerified: true,
    };
  } catch (error) {
    throw new Error("Google authentication failed: " + error.message);
  }
};

const authenticateGoogleUser = async (googleProfile) => {
  let user = await User.findOne({
    googleId: googleProfile.googleId,
  });

  if (user) {
    if (!user.isActive) {
      throw new Error("This account is inactive");
    }

    return user;
  }

  user = await User.findOne({
    email: googleProfile.email,
  });

  if (user) {
    if (!user.isActive) {
      throw new Error("This account is inactive");
    }

    if (!user.isEmailVerified) {
      throw new Error(
        "An account with this email already exists. Please verify your email before linking Google."
      );
    }

    if (!user.authProviders.includes("google")) {
      user.authProviders.push("google");
    }

    user.googleId = googleProfile.googleId;
    user.isEmailVerified = true;

    if (!user.avatar && googleProfile.avatar) {
      user.avatar = googleProfile.avatar;
    }

    await user.save();
    return user;
  }

  return User.create({
    name: googleProfile.name,
    email: googleProfile.email,
    googleId: googleProfile.googleId,
    avatar: googleProfile.avatar,
    isEmailVerified: true,
    authProviders: ["google"],
  });
};

module.exports = {
  verifyGoogleToken,
  authenticateGoogleUser,
};