import express from 'express';
import cors from 'cors';
import bcrypt from 'bcryptjs';
import User from './db.js';

const app = express();
const PORT = 3001;

app.use(cors());
app.use(express.json());

// 注册路由
app.post('/api/signup', async (req, res) => {
  try {
    const { username, password } = req.body;
    console.log('注册请求:', { username, password });
    
    // 检查用户名是否已存在
    const existingUser = await User.findOne({ username });
    console.log('检查用户名是否存在:', existingUser);
    if (existingUser) {
      return res.status(400).json({ message: 'Username already exists' });
    }
    
    // 加密密码
    const hashedPassword = await bcrypt.hash(password, 10);
    console.log('加密后的密码:', hashedPassword);
    
    // 创建新用户
    const newUser = new User({
      username,
      password: hashedPassword
    });
    
    await newUser.save();
    console.log('注册成功:', newUser);
    res.status(201).json({ message: 'Registration successful' });
  } catch (error) {
    console.error('注册错误:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// 登录路由
app.post('/api/signin', async (req, res) => {
  try {
    const { username, password } = req.body;
    console.log('登录请求:', { username, password });
    
    // 查找用户
    const user = await User.findOne({ username });
    console.log('查找用户结果:', user);
    if (!user) {
      console.log('用户不存在');
      return res.status(400).json({ message: 'Invalid username or password' });
    }
    
    // 验证密码
    console.log('存储的密码:', user.password);
    const isPasswordValid = await bcrypt.compare(password, user.password);
    console.log('密码验证结果:', isPasswordValid);
    if (!isPasswordValid) {
      console.log('密码错误');
      return res.status(400).json({ message: 'Invalid username or password' });
    }
    
    console.log('登录成功');
    res.status(200).json({ message: 'Login successful' });
  } catch (error) {
    console.error('登录错误:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

app.listen(PORT, () => {
  console.log(`服务器运行在端口 ${PORT}`);
});