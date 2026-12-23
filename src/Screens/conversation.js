import React, { useState } from 'react';
import { View, Text, Image } from 'react-native';
import { Button, Field } from '../components';
import { request, photoUrl } from '../DataBase/api';
import { styles } from '../styles';

export default function Conversation({
    screen,
    userId,
    value,
    userQuery,
    run,
    reload,
    setStack,
    busy,
}) {
    const [message, setMessage] = useState('');
    function send(first) {
        run(async () => {
            if (!message.trim()) throw new Error('Write a message first.');
            const path = first
                ? '/reports/' + screen.id + '/contact'
                : '/conversations/' + screen.id + '/messages';
            const response = await request(path + '?' + userQuery, 'POST', {
                MessageText: message.trim(),
            });
            setMessage('');
            reload();
            if (first) {
                setStack([
                    { name: 'Messages' },
                    { name: 'Conversation', id: response.ConversationId, item: screen.item },
                ]);
            }
        });
    }

    const first = screen.name === 'Contact';
    const item = screen.item;
    return (
        <>
            <View style={[styles.card, styles.row]}>
                {!!item.PhotoUrl && (
                    <Image source={{ uri: photoUrl(item.PhotoUrl) }} style={styles.thumb} />
                )}
                <View style={styles.grow}>
                    <Text style={styles.cardTitle}>{item.ItemName}</Text>
                    <Text style={styles.muted}>
                        {item.Location
                            ? item.Location + ' · ' + item.CategoryName
                            : item.OtherStudent + ' · ' + item.Status}
                    </Text>
                </View>
            </View>
            {!first &&
                value &&
                (value.length ? (
                    value.map(entry => (
                        <View
                            key={entry.MessageId}
                            style={[
                                styles.bubble,
                                entry.SenderUserId === userId && styles.ownBubble,
                            ]}
                        >
                            <Text
                                style={[
                                    styles.label,
                                    entry.SenderUserId === userId && styles.white,
                                ]}
                            >
                                {entry.SenderUserId === userId ? 'You' : entry.SenderName}
                            </Text>
                            <Text
                                style={[styles.body, entry.SenderUserId === userId && styles.white]}
                            >
                                {entry.MessageText}
                            </Text>
                        </View>
                    ))
                ) : (
                    <Text style={styles.muted}>No messages yet.</Text>
                ))}
            {(first || value) && (
                <>
                    <Field
                        label="Message"
                        placeholder="Type a message..."
                        value={message}
                        onChangeText={setMessage}
                        multiline
                        maxLength={1000}
                    />
                    <Button title="Send message" onPress={() => send(first)} disabled={busy} />
                </>
            )}
        </>
    );
}
