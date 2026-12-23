import React, { useState } from 'react';
import { View, Text, Image, Alert } from 'react-native';
import { Button, Badges } from '../components';
import { request, photoUrl } from '../DataBase/api';
import { styles } from '../styles';

export default function ReportDetails({
    value,
    userId,
    openForm,
    busy,
    show,
    run,
    userQuery,
    reload,
    tab,
}) {
    const [failedPhoto, setFailedPhoto] = useState(null);

    function confirmReportAction(report, remove) {
        Alert.alert(
            remove ? 'Delete report?' : 'Mark report resolved?',
            remove
                ? 'This also deletes its conversations and messages.'
                : 'This removes the report from the open list.',
            [
                { text: 'Cancel', style: 'cancel' },
                {
                    text: remove ? 'Delete' : 'Mark resolved',
                    style: remove ? 'destructive' : 'default',
                    onPress: () =>
                        run(async () => {
                            const path =
                                '/reports/' +
                                report.ReportId +
                                (remove ? '' : '/resolve') +
                                '?' +
                                userQuery;
                            await request(path, remove ? 'DELETE' : 'POST');
                            reload();
                            if (remove) tab('My Reports');
                        }),
                },
            ],
        );
    }

    if (!value) return null;
    return (
        <View style={styles.card}>
            {!!value.PhotoUrl && failedPhoto === value.PhotoUrl ? (
                <Button
                    title="Photo unavailable. Retry"
                    secondary
                    onPress={() => setFailedPhoto(null)}
                />
            ) : value.PhotoUrl ? (
                <Image
                    accessibilityLabel={value.ItemName}
                    style={styles.cover}
                    source={{ uri: photoUrl(value.PhotoUrl) }}
                    onError={() => setFailedPhoto(value.PhotoUrl)}
                />
            ) : null}
            <Text style={styles.cardTitle}>{value.ItemName}</Text>
            <Badges report={value} />
            <Text style={styles.body}>
                {value.CategoryName} · {value.Location}
            </Text>
            <Text style={styles.muted}>Posted by {value.PostedBy}</Text>
            {!!value.Description && <Text style={styles.body}>{value.Description}</Text>}
            {value.OwnerUserId === userId ? (
                <>
                    <Button title="Edit report" onPress={() => openForm(value)} disabled={busy} />
                    {value.Status === 'Open' && (
                        <Button
                            title="Mark resolved"
                            secondary
                            onPress={() => confirmReportAction(value, false)}
                            disabled={busy}
                        />
                    )}
                    <Button
                        title="Delete report"
                        danger
                        onPress={() => confirmReportAction(value, true)}
                        disabled={busy}
                    />
                </>
            ) : (
                value.Status === 'Open' && (
                    <Button
                        title={value.ReportType === 'Lost' ? 'I found this' : 'Contact finder'}
                        onPress={() => {
                            show('Contact', { id: value.ReportId, item: value });
                        }}
                        disabled={busy}
                    />
                )
            )}
        </View>
    );
}
