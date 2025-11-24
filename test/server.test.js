import request from 'supertest';
import app from '../server.js';

describe('File Management API', () => {
  it('should get all files', async () => {
    const response = await request(app).get('/api/files');
    expect(response.statusCode).toBe(200);
    expect(Array.isArray(response.body)).toBe(true);
  });
});
