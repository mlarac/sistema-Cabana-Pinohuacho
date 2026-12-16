require('dotenv').config();

const mysqlOptions = {
  dialect: 'mysql',
  logging: false,
  dialectOptions: {
    charset: 'utf8mb4',
    ...(process.env.DB_SSL === 'true' ? { ssl: { rejectUnauthorized: false } } : {})
  },
  pool: {
    max: 10,
    min: 0,
    acquire: 30000,
    idle: 10000
  }
};

const productionConfig = process.env.DATABASE_URL
  ? {
      use_env_variable: 'DATABASE_URL',
      ...mysqlOptions
    }
  : {
      host: process.env.DB_HOST || '127.0.0.1',
      port: parseInt(process.env.DB_PORT, 10) || 3306,
      database: process.env.DB_NAME || 'cabana_pinohuacho',
      username: process.env.DB_USER || 'root',
      password: process.env.DB_PASS || '',
      ...mysqlOptions
    };

module.exports = {
  development: {
    dialect: 'sqlite',
    storage: './database.sqlite',
    logging: false
  },
  test: {
    dialect: 'sqlite',
    storage: ':memory:',
    logging: false
  },
  production: productionConfig
};
