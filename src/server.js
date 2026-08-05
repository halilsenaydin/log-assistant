const app = require('./app');

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log(`Sprint effort log running at http://localhost:${PORT}`);
});
