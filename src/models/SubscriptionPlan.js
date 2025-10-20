// // src/models/SubscriptionPlan.js
// import mongoose from 'mongoose';

// const subscriptionPlanSchema = new mongoose.Schema({
//   name: {
//     type: String,
//     required: [true, 'Plan name is required'],
//     unique: true,
//     trim: true
//   },
//   displayName: {
//     type: String,
//     required: true
//   },
//   description: {
//     type: String,
//     maxlength: [1000, 'Description cannot exceed 1000 characters']
//   },
//   price: {
//     amount: {
//       type: Number,
//       required: [true, 'Price is required'],
//       min: 0
//     },
//     currency: {
//       type: String,
//       default: 'INR',
//       uppercase: true
//     }
//   },
//   duration: {
//     value: {
//       type: Number,
//       required: true,
//       min: 1
//     },
//     unit: {
//       type: String,
//       enum: ['day', 'month', 'year'],
//       default: 'month'
//     }
//   },
//   features: {
//     maxUsers: {
//       type: Number,
//       required: true,
//       default: 10
//     },
//     maxExams: {
//       type: Number,
//       required: true,
//       default: 5
//     },
//     maxQuestionsPerExam: {
//       type: Number,
//       required: true,
//       default: 50
//     },
//     storageLimit: {
//       type: Number, // in MB
//       required: true,
//       default: 1024
//     },
//     customBranding: {
//       type: Boolean,
//       default: false
//     },
//     customDomain: {
//       type: Boolean,
//       default: false
//     },
//     analytics: {
//       type: Boolean,
//       default: false
//     },
//     apiAccess: {
//       type: Boolean,
//       default: false
//     },
//     prioritySupport: {
//       type: Boolean,
//       default: false
//     }
//   },
//   tierLevel: {
//     type: Number,
//     required: true,
//     default: 0 // 0: Free, 1: Basic, 2: Pro, 3: Enterprise
//   },
//   isActive: {
//     type: Boolean,
//     default: true
//   },
//   isFree: {
//     type: Boolean,
//     default: false
//   },
//   stripeProductId: {
//     type: String,
//     default: null
//   },
//   stripePriceId: {
//     type: String,
//     default: null
//   }
// }, {
//   timestamps: true
// });

// subscriptionPlanSchema.index({ isActive: 1, tierLevel: 1 });
// subscriptionPlanSchema.index({ name: 1 });

// export default mongoose.model('SubscriptionPlan', subscriptionPlanSchema);



// src/models/SubscriptionPlan.js
import mongoose from 'mongoose';

const subscriptionPlanSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Plan name is required'],
    unique: true,  // ← This automatically creates a unique index
    trim: true
    // No 'index: true' needed here
  },
  displayName: {
    type: String,
    required: true
  },
  description: {
    type: String,
    maxlength: [1000, 'Description cannot exceed 1000 characters']
  },
  price: {
    amount: {
      type: Number,
      required: [true, 'Price is required'],
      min: 0
    },
    currency: {
      type: String,
      default: 'INR',
      uppercase: true
    }
  },
  duration: {
    value: {
      type: Number,
      required: true,
      min: 1
    },
    unit: {
      type: String,
      enum: ['day', 'month', 'year'],
      default: 'month'
    }
  },
  features: {
    maxUsers: {
      type: Number,
      required: true,
      default: 10
    },
    maxExams: {
      type: Number,
      required: true,
      default: 5
    },
    maxQuestionsPerExam: {
      type: Number,
      required: true,
      default: 50
    },
    storageLimit: {
      type: Number, // in MB
      required: true,
      default: 1024
    },
    customBranding: {
      type: Boolean,
      default: false
    },
    customDomain: {
      type: Boolean,
      default: false
    },
    analytics: {
      type: Boolean,
      default: false
    },
    apiAccess: {
      type: Boolean,
      default: false
    },
    prioritySupport: {
      type: Boolean,
      default: false
    }
  },
  tierLevel: {
    type: Number,
    required: true,
    default: 0 // 0: Free, 1: Basic, 2: Pro, 3: Enterprise
  },
  isActive: {
    type: Boolean,
    default: true
  },
  isFree: {
    type: Boolean,
    default: false
  },
  stripeProductId: {
    type: String,
    default: null
  },
  stripePriceId: {
    type: String,
    default: null
  }
}, {
  timestamps: true
});

// KEEP this compound index
subscriptionPlanSchema.index({ isActive: 1, tierLevel: 1 });

// REMOVE this line - it's creating a duplicate index
// subscriptionPlanSchema.index({ name: 1 });

export default mongoose.model('SubscriptionPlan', subscriptionPlanSchema);