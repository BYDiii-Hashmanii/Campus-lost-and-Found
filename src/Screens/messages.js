import React from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import { styles } from '../styles';

export default function Messages({ value, show }) {
    if (!value) return null;
    if (!value.length)
        return <Text style={styles.muted}>Your report conversations will appear here.</Text>;
    return value.map(thread => (
        <TouchableOpacity
            key={thread.ConversationId}
            accessibilityRole="button"
            style={[styles.card, styles.row]}
            onPress={() => {
                show('Conversation', { id: thread.ConversationId, item: thread });
            }}
        >
            <View style={styles.grow}>
                <Text style={styles.cardTitle}>{thread.ItemName}</Text>
                <Text style={styles.muted}>
                    {thread.OtherStudent} · {thread.Status}
                </Text>
            </View>
            <Text style={styles.chevron}>›</Text>
        </TouchableOpacity>
    ));
}
