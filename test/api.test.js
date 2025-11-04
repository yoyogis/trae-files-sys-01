const request = require('supertest');
const app = require('../server');
const chai = require('chai');
const expect = chai.expect;
const fs = require('fs');
const path = require('path');

// 测试用户数据
const testUser = {
  username: 'testuser',
  password: 'testpassword'
};

// 测试文件路径
const testFilePath = path.join(__dirname, '../test.txt');

describe('File Management System API', () => {
  let token;
  let userId;
  let fileId;

  // 在所有测试之前运行
  before((done) => {
    // 确保测试文件存在
    fs.writeFileSync(testFilePath, 'This is a test file');
    done();
  });

  // 在所有测试之后运行
  after((done) => {
    // 删除测试文件
    fs.unlinkSync(testFilePath);
    done();
  });

  // 测试用户注册
  describe('User Registration', () => {
    it('should register a new user', (done) => {
      request(app)
        .post('/api/register')
        .send(testUser)
        .expect(200)
        .end((err, res) => {
          if (err) return done(err);
          expect(res.body).to.have.property('token');
          expect(res.body.user).to.have.property('id');
          expect(res.body.user.username).to.equal(testUser.username);
          token = res.body.token;
          userId = res.body.user.id;
          done();
        });
    });

    it('should not register a user with existing username', (done) => {
      request(app)
        .post('/api/register')
        .send(testUser)
        .expect(400)
        .end((err, res) => {
          if (err) return done(err);
          expect(res.body).to.have.property('error');
          expect(res.body.error).to.equal('Username already exists');
          done();
        });
    });
  });

  // 测试用户登录
  describe('User Login', () => {
    it('should login with correct credentials', (done) => {
      request(app)
        .post('/api/login')
        .send(testUser)
        .expect(200)
        .end((err, res) => {
          if (err) return done(err);
          expect(res.body).to.have.property('token');
          expect(res.body.user).to.have.property('id');
          expect(res.body.user.username).to.equal(testUser.username);
          done();
        });
    });

    it('should not login with incorrect password', (done) => {
      request(app)
        .post('/api/login')
        .send({ username: testUser.username, password: 'wrongpassword' })
        .expect(401)
        .end((err, res) => {
          if (err) return done(err);
          expect(res.body).to.have.property('error');
          expect(res.body.error).to.equal('Invalid username or password');
          done();
        });
    });
  });

  // 测试文件上传
  describe('File Upload', () => {
    it('should upload a file', (done) => {
      request(app)
        .post('/api/upload')
        .set('Authorization', `Bearer ${token}`)
        .attach('file', testFilePath)
        .field('isPublic', 'false')
        .expect(200)
        .end((err, res) => {
          if (err) return done(err);
          expect(res.body).to.have.property('id');
          expect(res.body).to.have.property('filename');
          expect(res.body).to.have.property('originalname');
          expect(res.body.originalname).to.equal('test.txt');
          expect(res.body).to.have.property('userId');
          expect(res.body.userId).to.equal(userId);
          expect(res.body).to.have.property('isPublic');
          expect(res.body.isPublic).to.equal(0);
          fileId = res.body.id;
          done();
        });
    });
  });

  // 测试文件列表获取
  describe('File List', () => {
    it('should get file list for authenticated user', (done) => {
      request(app)
        .get('/api/files')
        .set('Authorization', `Bearer ${token}`)
        .expect(200)
        .end((err, res) => {
          if (err) return done(err);
          expect(res.body).to.be.an('array');
          expect(res.body.length).to.be.greaterThan(0);
          done();
        });
    });
  });

  // 测试文件下载
  describe('File Download', () => {
    it('should download a file', (done) => {
      request(app)
        .get(`/api/files/${fileId}`)
        .set('Authorization', `Bearer ${token}`)
        .expect(200)
        .expect('Content-Disposition', /attachment/)
        .end((err, res) => {
          if (err) return done(err);
          done();
        });
    });
  });

  // 测试文件删除
  describe('File Delete', () => {
    it('should delete a file and verify it is no longer accessible', (done) => {
      // 首先删除文件
      request(app)
        .delete(`/api/files/${fileId}`)
        .set('Authorization', `Bearer ${token}`)
        .expect(200)
        .end((err, res) => {
          if (err) return done(err);
          // 验证文件已被删除，无法再访问
          request(app)
            .get(`/api/files/${fileId}`)
            .set('Authorization', `Bearer ${token}`)
            .expect(404)
            .end((err) => {
              if (err) return done(err);
              done();
            });
        });
    });
  });
});