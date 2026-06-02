import { DataTypes } from 'sequelize';
import { v4 as uuidv4 } from 'uuid';

/**
 * Product Model
 * Represents products available in the e-commerce store
 */
export default function initProductModel(sequelize) {
  const Product = sequelize.define('Product', {
    id: {
      type: DataTypes.UUID,
      primaryKey: true,
      defaultValue: uuidv4,
      allowNull: false,
    },
    name: {
      type: DataTypes.STRING(255),
      unique: true,
      allowNull: false,
    },
    description: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    price: {
      type: DataTypes.DECIMAL(12, 2),
      allowNull: false,
      validate: {
        isDecimal: true,
        min: 0,
      },
    },
    stock: {
      type: DataTypes.INTEGER,
      defaultValue: 0,
      allowNull: false,
      validate: {
        isInt: true,
        min: 0,
      },
    },
    category: {
      type: DataTypes.STRING(100),
      allowNull: true,
    },
    image_url: {
      type: DataTypes.STRING(500),
      allowNull: true,
    },
    deleted_at: {
      type: DataTypes.DATE,
      allowNull: true,
      defaultValue: null,
    },
  }, {
    sequelize,
    modelName: 'Product',
    tableName: 'products',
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

  return Product;
}
