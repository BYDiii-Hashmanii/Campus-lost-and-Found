import React from 'react';
import Renderer, { act } from 'react-test-renderer';
import { TouchableOpacity, Text } from 'react-native';
import App from '../App';
import { Button, Field } from '../src/components';
import { request } from '../src/DataBase/api';

jest.mock('../src/DataBase/api', () => ({ request: jest.fn() }));
jest.mock(
    'react-native-safe-area-context',
    () => require('react-native-safe-area-context/jest/mock').default,
);

test('sign in opens Browse and uses the returned user ID for My Reports', async () => {
    const api = request as jest.Mock;
    api.mockResolvedValueOnce({ UserId: 42 }).mockResolvedValue([]);
    let app!: Renderer.ReactTestRenderer;
    await act(async () => {
        app = Renderer.create(<App />);
    });
    const fields = app.root.findAllByType(Field);
    await act(async () => {
        fields[0].props.onChangeText('student@example.test');
        fields[1].props.onChangeText('demo');
    });
    await act(async () => {
        app.root.findAllByType(Button)[0].props.onPress();
    });
    expect(api).toHaveBeenCalledWith('/login', 'POST', {
        CampusEmail: 'student@example.test',
        Password: 'demo',
    });
    expect(api).toHaveBeenCalledWith('/reports?type=All&search=');
    const mine = app.root
        .findAllByType(TouchableOpacity)
        .find(button =>
            button.findAllByType(Text).some(label => label.props.children === 'My Reports'),
        );
    await act(async () => {
        mine!.props.onPress();
    });
    expect(api).toHaveBeenCalledWith('/reports/mine?userId=42&status=All');
    await act(async () => {
        app.unmount();
    });
}, 60000);
jest.mock('react-native-image-picker', () => ({ launchImageLibrary: jest.fn() }));
