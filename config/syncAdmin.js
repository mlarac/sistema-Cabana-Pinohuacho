/**
 * Sincroniza el usuario administrador en la base de datos usando las variables del .env:
 * ADMIN_USERNAME, ADMIN_EMAIL y ADMIN_PASSWORD.
 * Útil si ya ejecutaste el seeder antes con los valores por defecto.
 */
require('dotenv').config();
const { sequelize, User } = require('../models');

async function syncAdmin() {
  const username = (process.env.ADMIN_USERNAME || '').trim();
  const email = (process.env.ADMIN_EMAIL || '').trim();
  const password = process.env.ADMIN_PASSWORD || '';

  if (!username || !email || !password) {
    console.error('Error: Debes definir ADMIN_USERNAME, ADMIN_EMAIL y ADMIN_PASSWORD en tu archivo .env');
    process.exit(1);
  }

  try {
    await sequelize.authenticate();

    let admin = await User.findOne({ where: { isAdmin: true }, order: [['id', 'ASC']] });

    if (admin) {
      admin.username = username;
      admin.email = email;
      admin.password = password; // El hook beforeUpdate de User hashea automáticamente
      await admin.save();
      console.log(`Usuario admin actualizado desde .env: "${username}" (${email})`);
    } else {
      await User.create({
        username,
        email,
        password,
        isAdmin: true
      });
      console.log(`Usuario admin creado desde .env: "${username}" (${email})`);
    }

    await sequelize.close();
    process.exit(0);
  } catch (error) {
    console.error('Error sincronizando usuario admin:', error);
    process.exit(1);
  }
}

syncAdmin();
