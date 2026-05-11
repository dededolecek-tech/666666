// 内存存储实现
const users = [];

// 模拟用户模型
class User {
  constructor(username, password) {
    this.username = username;
    this.password = password;
    this.createdAt = new Date();
  }

  static findOne(query) {
    return Promise.resolve(users.find(user => user.username === query.username));
  }

  save() {
    users.push(this);
    return Promise.resolve(this);
  }
}

console.log('使用内存存储');
export default User;