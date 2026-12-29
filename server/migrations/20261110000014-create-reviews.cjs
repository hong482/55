const { DataTypes, Sequelize } = require('sequelize');

module.exports = {
  async up(queryInterface) {
    await queryInterface.createTable(
      'reviews',
      {
        id: { type: DataTypes.BIGINT.UNSIGNED, autoIncrement: true, primaryKey: true },
        order_id: {
          type: DataTypes.BIGINT.UNSIGNED,
          allowNull: false,
          references: { model: 'orders', key: 'id' },
        },
        user_id: {
          type: DataTypes.BIGINT.UNSIGNED,
          allowNull: false,
          references: { model: 'users', key: 'id' },
        },
        rider_id: {
          type: DataTypes.BIGINT.UNSIGNED,
          allowNull: false,
          references: { model: 'riders', key: 'id' },
        },
        rating: { type: DataTypes.TINYINT, allowNull: false },
        tags: { type: DataTypes.JSON, allowNull: true },
        content: { type: DataTypes.STRING(50), allowNull: true },
        created_at: {
          type: DataTypes.DATE,
          allowNull: false,
          defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
        },
        updated_at: {
          type: DataTypes.DATE,
          allowNull: false,
          defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
        },
      },
      { charset: 'utf8mb4', collate: 'utf8mb4_unicode_ci' },
    );

    await queryInterface.addIndex('reviews', ['order_id'], {
      unique: true,
      name: 'uk_review_order',
    });
    await queryInterface.addIndex('reviews', ['rider_id', 'created_at'], {
      name: 'idx_review_rider',
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('reviews');
  },
};
