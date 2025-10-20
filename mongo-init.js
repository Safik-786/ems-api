// MongoDB initialization script
db.createUser({
  user: "auth_user",
  pwd: "auth_password",
  roles: [
    {
      role: "readWrite",
      db: "auth_db"
    }
  ]
});

// Create collections with validation
db.createCollection("users", {
  validator: {
    $jsonSchema: {
      bsonType: "object",
      required: ["firstName", "lastName", "email", "password"],
      properties: {
        firstName: {
          bsonType: "string",
          minLength: 2,
          maxLength: 50
        },
        lastName: {
          bsonType: "string",
          minLength: 2,
          maxLength: 50
        },
        email: {
          bsonType: "string",
          pattern: "^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\\.[a-zA-Z]{2,}$"
        },
        password: {
          bsonType: "string",
          minLength: 8
        },
        role: {
          bsonType: "string",
          enum: ["admin", "moderator", "user"]
        },
        accountStatus: {
          bsonType: "string",
          enum: ["active", "pending", "suspended", "deactivated"]
        }
      }
    }
  }
});

// Create indexes
db.users.createIndex({ "email": 1 }, { unique: true });
db.users.createIndex({ "createdAt": -1 });
db.users.createIndex({ "role": 1 });
db.users.createIndex({ "accountStatus": 1 });
db.users.createIndex({ "emailVerificationToken": 1 });
db.users.createIndex({ "passwordResetToken": 1 });

db.refreshtokens.createIndex({ "token": 1 }, { unique: true });
db.refreshtokens.createIndex({ "user": 1 });
db.refreshtokens.createIndex({ "expiresAt": 1 }, { expireAfterSeconds: 0 });
db.refreshtokens.createIndex({ "createdAt": -1 });