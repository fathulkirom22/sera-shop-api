import sequelize from '../config/database.js';
import initUserModel from './User.js';
import initProductModel from './Product.js';
import initOrderModel from './Order.js';
import initOrderItemModel from './OrderItem.js';
import initActivityLogModel from './ActivityLog.js';

// Initialize all models
const User = initUserModel(sequelize);
const Product = initProductModel(sequelize);
const Order = initOrderModel(sequelize);
const OrderItem = initOrderItemModel(sequelize);
const ActivityLog = initActivityLogModel(sequelize);

/**
 * Set up all model associations
 * This function must be called after all models are initialized
 */
function setupAssociations() {
  // User associations
  User.hasMany(Order, {
    foreignKey: 'userId',
    as: 'orders',
    onDelete: 'RESTRICT',
    onUpdate: 'CASCADE',
  });

  User.hasMany(ActivityLog, {
    foreignKey: 'userId',
    as: 'activityLogs',
    onDelete: 'SET NULL',
    onUpdate: 'CASCADE',
  });

  // Product associations
  Product.hasMany(OrderItem, {
    foreignKey: 'productId',
    as: 'orderItems',
    onDelete: 'RESTRICT',
    onUpdate: 'CASCADE',
  });

  // Order associations
  Order.belongsTo(User, {
    foreignKey: 'userId',
    as: 'user',
  });

  Order.hasMany(OrderItem, {
    foreignKey: 'orderId',
    as: 'items',
    onDelete: 'CASCADE',
    onUpdate: 'CASCADE',
  });

  Order.hasMany(ActivityLog, {
    foreignKey: 'orderId',
    as: 'orderActivityLogs',
    onDelete: 'SET NULL',
    onUpdate: 'CASCADE',
  });

  // OrderItem associations
  OrderItem.belongsTo(Order, {
    foreignKey: 'orderId',
    as: 'order',
  });

  OrderItem.belongsTo(Product, {
    foreignKey: 'productId',
    as: 'product',
  });

  // ActivityLog associations
  ActivityLog.belongsTo(User, {
    foreignKey: 'userId',
    as: 'user',
  });

  ActivityLog.belongsTo(Order, {
    foreignKey: 'orderId',
    as: 'order',
  });
}

// Set up associations - temporarily disabled due to alias conflicts
// setupAssociations();

export {
  sequelize,
  User,
  Product,
  Order,
  OrderItem,
  ActivityLog,
  setupAssociations,
};

export default {
  sequelize,
  User,
  Product,
  Order,
  OrderItem,
  ActivityLog,
  setupAssociations,
};
