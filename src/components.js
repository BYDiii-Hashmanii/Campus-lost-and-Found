import React from 'react';
import { Text, View, TextInput, TouchableOpacity } from 'react-native';
import { styles } from './styles';
export function Button({ title, onPress, secondary, danger, disabled }) {
    return (
        <TouchableOpacity
            accessibilityRole="button"
            onPress={onPress}
            disabled={disabled}
            style={[
                styles.button,
                secondary && styles.secondary,
                danger && styles.danger,
                disabled && styles.disabled,
            ]}
        >
            <Text
                style={[
                    styles.buttonText,
                    secondary && styles.secondaryText,
                    danger && styles.dangerText,
                ]}
            >
                {title}
            </Text>
        </TouchableOpacity>
    );
}

export function Field({ label, ...props }) {
    return (
        <View style={styles.field}>
            {!!label && <Text style={styles.label}>{label}</Text>}
            <TextInput
                accessibilityLabel={label}
                placeholderTextColor="#676378"
                style={[styles.input, props.multiline && styles.multiline]}
                {...props}
            />
        </View>
    );
}

export function Chips({ values, selected, onSelect }) {
    return (
        <View style={styles.chips}>
            {values.map(({ id, label }) => (
                <TouchableOpacity
                    accessibilityRole="button"
                    accessibilityState={{ selected: selected === id }}
                    key={id}
                    onPress={() => onSelect(id)}
                    style={[styles.chip, selected === id && styles.chipActive]}
                >
                    <Text style={[styles.chipText, selected === id && styles.chipActiveText]}>
                        {label}
                    </Text>
                </TouchableOpacity>
            ))}
        </View>
    );
}

export const options = labels => labels.map(label => ({ id: label, label }));
export function Badges({ report }) {
    return (
        <View style={styles.badges}>
            <Text
                style={[styles.badge, report.ReportType === 'Found' ? styles.found : styles.lost]}
            >
                {report.ReportType}
            </Text>
            <Text style={[styles.badge, styles.status]}>{report.Status}</Text>
        </View>
    );
}
