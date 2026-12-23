import React from 'react';
import { View, Text, TouchableOpacity, Image } from 'react-native';
import { Button, Field, Chips, options, Badges } from '../components';
import { photoUrl } from '../DataBase/api';
import { styles } from '../styles';

export default function Reports({
    screen,
    value,
    show,
    type,
    setType,
    status,
    setStatus,
    searchText,
    setSearchText,
    setSearch,
    openForm,
    busy,
}) {
    function reportList(reports) {
        if (!reports.length) return <Text style={styles.muted}>No reports to show.</Text>;
        return reports.map(report => (
            <TouchableOpacity
                key={report.ReportId}
                accessibilityRole="button"
                onPress={() => show('Report details', { id: report.ReportId })}
                style={[styles.card, styles.row]}
            >
                {report.PhotoUrl && (
                    <Image style={styles.thumb} source={{ uri: photoUrl(report.PhotoUrl) }} />
                )}
                <View style={styles.grow}>
                    <Text style={styles.cardTitle}>{report.ItemName}</Text>
                    <Text style={styles.muted}>
                        {report.Location} · {report.CategoryName}
                    </Text>
                    <Badges report={report} />
                </View>
                <Text style={styles.chevron}>›</Text>
            </TouchableOpacity>
        ));
    }

    if (screen.name === 'Browse') {
        return (
            <>
                <View style={styles.row}>
                    <View style={styles.grow}>
                        <Field
                            placeholder="Search reports"
                            accessibilityLabel="Search reports"
                            value={searchText}
                            onChangeText={setSearchText}
                            returnKeyType="search"
                            onSubmitEditing={() => setSearch(searchText.trim())}
                        />
                    </View>
                    <Button
                        title="Search"
                        onPress={() => setSearch(searchText.trim())}
                        disabled={busy}
                    />
                </View>
                <Chips
                    values={options(['All', 'Lost', 'Found'])}
                    selected={type}
                    onSelect={setType}
                />
                <Button
                    title="Report an item"
                    secondary
                    onPress={() => openForm()}
                    disabled={busy}
                />
                {value && reportList(value)}
            </>
        );
    }
    return (
        <>
            <Chips
                values={options(['All', 'Open', 'Resolved'])}
                selected={status}
                onSelect={setStatus}
            />
            {value && reportList(value)}
        </>
    );
}
