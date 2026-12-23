import React from 'react';
import { View, Text } from 'react-native';
import { styles } from '../styles';

export default function Summary({ value }) {
    if (!value) return null;
    return (
        <View style={styles.card}>
            <Text style={styles.cardTitle}>Open reports by category</Text>
            {!value.length && <Text style={styles.muted}>No categories available.</Text>}
            {value.map(category => (
                <View style={[styles.row, styles.countRow]} key={category.CategoryId}>
                    <Text style={[styles.body, styles.grow]}>{category.CategoryName}</Text>
                    <Text style={styles.count}>{category.OpenReportCount}</Text>
                </View>
            ))}
        </View>
    );
}
