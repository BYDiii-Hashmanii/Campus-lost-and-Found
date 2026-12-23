const originalFetch = global.fetch;
const base = 'http://example.test/CampusLostAndFound';
process.env.EXPO_PUBLIC_API_URL = base + '/api/default/';
const { request, photoUrl } = require('../src/DataBase/api');

afterEach(() => {
    global.fetch = originalFetch;
});

test('keeps the virtual directory and uses the API prefix once', async () => {
    const data = { MessageText: 'At the desk' };
    global.fetch = jest.fn().mockResolvedValue({
        status: 201,
        ok: true,
        text: async () => '{"ConversationId":17}',
    });
    const path = '/reports/3/contact?userId=8';
    expect(await request(path, 'POST', data)).toEqual({ ConversationId: 17 });
    expect(global.fetch).toHaveBeenCalledWith(
        base + '/api/default' + path,
        expect.objectContaining({ method: 'POST', body: JSON.stringify(data) }),
    );
    expect(photoUrl('api/default/photos/file.png')).toBe(base + '/api/default/photos/file.png/');
    expect(photoUrl(base + '/image.jpg')).toBe(base + '/image.jpg');
});

test('accepts empty delete responses and displays controller errors', async () => {
    global.fetch = jest
        .fn()
        .mockResolvedValueOnce({ status: 204 })
        .mockResolvedValueOnce({
            status: 401,
            ok: false,
            text: async () => '{"message":"Incorrect email or password."}',
        });
    expect(await request('/reports/3?userId=8', 'DELETE')).toBeNull();
    await expect(request('/login', 'POST', {})).rejects.toThrow('Incorrect email or password.');
});
