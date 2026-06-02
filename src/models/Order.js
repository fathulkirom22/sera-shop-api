import { DataTypes } from 'sequelize';
import { v4 as uuidv4 } from 'uuid';

/**
 * Order Model
 * Represents customer orders with status tracking and soft delete support
 */
export default function initOrderModel(sequelize) {
  const Order = sequelize.define('Order', {
    id: {
      type: DataTypes.UUID,
      primaryKey: true,
      defaultValue: uuidv4,
      allowNull: false,
    },
    userId: {
      type: DataTypes.UUID,
      allowNull: false,
      references: {
        model: 'users',
        key: 'id',
      },
      onDelete: 'RESTRICT',
      onUpdate: 'CASCADE',
    },
    status: {
      type: DataTypes.ENUM('pending', 'paid', 'shipped', 'delivered', 'cancelled'),
      defaultValue: 'pending',
      allowNull: false,
    },
    total_amount: {
      type: DataTypes.DECIMAL(12, 2),
      allowNull: false,
      validate: {
        isDecimal: true,
        min: 0,
      },
    },
    payment_method: {
      type: DataTypes.STRING(50),
      allowNull: true,
    },
    shipping_address: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    deleted_at: {
      type: DataTypes.DATE,
      allowNull: true,
      defaultValue: null,
    },
  }, {
    sequelize,
    modelName: 'Order',
    tableName: 'orders',
    timestamps: true,
    createdAt: 'createdAt',
    updatedAt: 'updatedAt',
    defaultScope: {
      where: {
        deleted_at: null,
      },
    },
    scopes: {
      withDeleted: {
        where: {},
      },
      onlyDeleted: {
        where: {
          deleted_at: {
            [sequelize.Sequelize.Op.not]: null,
          },
        },
      },
    },
  });

  // Add indexes

  return Order;
}
