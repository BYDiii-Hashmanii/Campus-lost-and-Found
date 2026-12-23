import React, { useState } from 'react';
import { View } from 'react-native';
import { Button, Field } from '../components';
import { request } from '../DataBase/api';
import { styles } from '../styles';

export default function Account({ screen, run, busy, setUser, reload, tab }) {
    const [account, setAccount] = useState({ FullName: '', CampusEmail: '', Password: '' });
    const setAccountField = (key, value) => setAccount(current => ({ ...current, [key]: value }));
    function submitAccount(register) {
        run(async () => {
            const payload = { CampusEmail: account.CampusEmail.trim(), Password: account.Password };
            if (register) payload.FullName = account.FullName.trim();
            const profile = await request(register ? '/register' : '/login', 'POST', payload);
            setUser(profile);
            setAccount({ FullName: '', CampusEmail: '', Password: '' });
            reload();
            tab('Browse');
        });
    }

    const register = screen.name === 'Create account';
    return (
        <View style={styles.card}>
            {register && (
                <Field
                    label="Full name"
                    placeholder="Your full name"
                    value={account.FullName}
                    onChangeText={v => setAccountField('FullName', v)}
                    maxLength={100}
                />
            )}
            <Field
                label="Campus email"
                value={account.CampusEmail}
                onChangeText={v => setAccountField('CampusEmail', v)}
                placeholder="name@campus.edu"
                keyboardType="email-address"
                autoCapitalize="none"
                maxLength={254}
            />
            <Field
                label="Password"
                value={account.Password}
                onChangeText={v => setAccountField('Password', v)}
                secureTextEntry
                autoCapitalize="none"
                maxLength={255}
            />
            <Button title={screen.name} onPress={() => submitAccount(register)} disabled={busy} />
            <Button
                title={register ? 'Back to sign in' : 'Create an account'}
                secondary
                disabled={busy}
                onPress={() => {
                    setAccountField('Password', '');
                    tab(register ? 'Sign in' : 'Create account');
                }}
            />
        </View>
    );
}
