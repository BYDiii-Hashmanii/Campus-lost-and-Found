import React, { useEffect, useState } from 'react';
import {
    ActivityIndicator,
    BackHandler,
    KeyboardAvoidingView,
    Platform,
    TouchableOpacity,
    ScrollView,
    Text,
    View,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { styles } from './src/styles';
import { request } from './src/DataBase/api';
import Account from './src/Screens/login_page';
import Reports from './src/Screens/reports';
import ReportDetails from './src/Screens/report_details';
import ReportForm from './src/Screens/report_form';
import Messages from './src/Screens/messages';
import Conversation from './src/Screens/conversation';
import Summary from './src/Screens/summary';
const tabs = ['Browse', 'My Reports', 'Messages', 'Summary'];

export default function App() {
    const [user, setUser] = useState(null);
    const [stack, setStack] = useState([{ name: 'Sign in' }]);
    const [type, setType] = useState('All');
    const [status, setStatus] = useState('All');
    const [searchText, setSearchText] = useState('');
    const [search, setSearch] = useState('');
    const [data, setData] = useState({ key: '', value: null, error: '' });
    const [refresh, setRefresh] = useState(0);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');

    const screen = stack[stack.length - 1];
    const userId = user?.UserId;
    const show = (name, params = {}) => {
        setError('');
        setStack(current => [...current, { name, ...params }]);
    };
    const tab = name => {
        setError('');
        setStack([{ name }]);
    };
    const back = () => {
        setError('');
        setStack(current => current.slice(0, -1));
    };
    const reload = () => setRefresh(value => value + 1);
    const userQuery = 'userId=' + userId;

    let path = null;
    switch (screen.name) {
        case 'Browse':
            path = '/reports?type=' + type + '&search=' + encodeURIComponent(search);
            break;
        case 'My Reports':
            path = '/reports/mine?' + userQuery + '&status=' + status;
            break;
        case 'Report details':
            path = '/reports/' + screen.id + '?' + userQuery;
            break;
        case 'New report':
        case 'Edit report':
            path = '/categories';
            break;
        case 'Messages':
            path = '/conversations?' + userQuery;
            break;
        case 'Conversation':
            path = '/conversations/' + screen.id + '/messages?' + userQuery;
            break;
        case 'Summary':
            path = '/summary';
            break;
    }

    const loadKey = path ? path + '#' + refresh : '';
    useEffect(() => {
        if (!path) return;
        let active = true;
        request(path)
            .then(value => {
                if (active) setData({ key: loadKey, value, error: '' });
            })
            .catch(failure => {
                if (active) setData({ key: loadKey, value: null, error: failure.message });
            });
        return () => {
            active = false;
        };
    }, [loadKey, path]);

    const loaded = data.key === loadKey;
    const value = loaded ? data.value : null;
    const loading = path && !loaded;
    const loadError = path && loaded ? data.error : '';

    async function run(action) {
        if (busy) return;
        setBusy(true);
        setError('');
        try {
            await action();
        } catch (failure) {
            setError(failure.message || 'Something went wrong.');
        } finally {
            setBusy(false);
        }
    }

    function signOut() {
        setUser(null);
        setSearch('');
        setSearchText('');
        setType('All');
        setStatus('All');
        reload();
        tab('Sign in');
    }

    function openForm(report) {
        show(report ? 'Edit report' : 'New report', { id: report?.ReportId, report });
    }
    useEffect(() => {
        const listener = BackHandler.addEventListener('hardwareBackPress', () => {
            if (busy) return true;
            if (stack.length === 1) return false;
            back();
            return true;
        });
        return () => listener.remove();
    }, [busy, stack.length]);
    function content() {
        switch (screen.name) {
            case 'Sign in':
            case 'Create account':
                return (
                    <Account
                        screen={screen}
                        run={run}
                        busy={busy}
                        setUser={setUser}
                        reload={reload}
                        tab={tab}
                    />
                );
            case 'Browse':
            case 'My Reports':
                return (
                    <Reports
                        screen={screen}
                        value={value}
                        show={show}
                        type={type}
                        setType={setType}
                        status={status}
                        setStatus={setStatus}
                        searchText={searchText}
                        setSearchText={setSearchText}
                        setSearch={setSearch}
                        openForm={openForm}
                        busy={busy}
                    />
                );
            case 'Report details':
                return (
                    <ReportDetails
                        value={value}
                        userId={userId}
                        openForm={openForm}
                        busy={busy}
                        show={show}
                        run={run}
                        userQuery={userQuery}
                        reload={reload}
                        tab={tab}
                    />
                );
            case 'New report':
            case 'Edit report':
                return (
                    <ReportForm
                        screen={screen}
                        value={value}
                        run={run}
                        busy={busy}
                        userQuery={userQuery}
                        reload={reload}
                        back={back}
                        setStatus={setStatus}
                        tab={tab}
                    />
                );
            case 'Messages':
                return <Messages value={value} show={show} />;
            case 'Contact':
            case 'Conversation':
                return (
                    <Conversation
                        screen={screen}
                        userId={userId}
                        value={value}
                        userQuery={userQuery}
                        run={run}
                        reload={reload}
                        setStack={setStack}
                        busy={busy}
                    />
                );
            case 'Summary':
                return <Summary value={value} />;
            default:
                return null;
        }
    }
    return (
        <SafeAreaProvider>
            <SafeAreaView style={styles.safe}>
                <KeyboardAvoidingView
                    style={styles.grow}
                    behavior={Platform.OS === 'ios' ? 'padding' : undefined}
                >
                    <View style={styles.header}>
                        <View style={[styles.row, styles.brandRow]}>
                            <Text style={styles.brand}>Campus Lost &amp; Found</Text>
                            {user && (
                                <TouchableOpacity
                                    accessibilityRole="button"
                                    disabled={busy}
                                    onPress={signOut}
                                >
                                    <Text style={styles.link}>Sign out</Text>
                                </TouchableOpacity>
                            )}
                        </View>
                        {stack.length > 1 && (
                            <TouchableOpacity
                                accessibilityRole="button"
                                disabled={busy}
                                onPress={back}
                            >
                                <Text style={styles.link}>‹ Back</Text>
                            </TouchableOpacity>
                        )}
                        <View style={styles.row}>
                            <Text accessibilityRole="header" style={[styles.heading, styles.grow]}>
                                {screen.name}
                            </Text>
                            {path && (
                                <TouchableOpacity
                                    accessibilityRole="button"
                                    onPress={reload}
                                    disabled={busy}
                                >
                                    <Text style={styles.link}>Refresh</Text>
                                </TouchableOpacity>
                            )}
                        </View>
                    </View>
                    <ScrollView
                        key={screen.name}
                        style={styles.grow}
                        contentContainerStyle={styles.content}
                        keyboardShouldPersistTaps="handled"
                    >
                        {!!loadError && (
                            <Text accessibilityRole="alert" style={styles.error}>
                                {loadError}
                            </Text>
                        )}
                        {!!(loading || busy) && <ActivityIndicator color="#392187" />}
                        {content()}
                        {!!error && (
                            <Text accessibilityRole="alert" style={styles.error}>
                                {error}
                            </Text>
                        )}
                    </ScrollView>
                    {user && (
                        <View style={styles.tabs}>
                            {tabs.map(name => {
                                const active = stack[0].name === name;
                                return (
                                    <TouchableOpacity
                                        key={name}
                                        accessibilityRole="tab"
                                        accessibilityState={{ selected: active }}
                                        onPress={() => {
                                            reload();
                                            tab(name);
                                        }}
                                        disabled={busy}
                                        style={[styles.tab, active && styles.activeTab]}
                                    >
                                        <Text
                                            style={[styles.tabText, active && styles.activeTabText]}
                                        >
                                            {name}
                                        </Text>
                                    </TouchableOpacity>
                                );
                            })}
                        </View>
                    )}
                </KeyboardAvoidingView>
            </SafeAreaView>
        </SafeAreaProvider>
    );
}
