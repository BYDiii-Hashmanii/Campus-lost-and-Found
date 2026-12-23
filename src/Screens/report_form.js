import React, { useState } from 'react';
import { View, Text, Image } from 'react-native';
import { Button, Field, Chips, options } from '../components';
import { request, photoUrl } from '../DataBase/api';
import { styles } from '../styles';
import { launchImageLibrary } from 'react-native-image-picker';
const blankReport = {
    ItemName: '',
    ReportType: 'Lost',
    CategoryId: null,
    Location: '',
    Description: '',
    PhotoUrl: null,
    PhotoBase64: null,
    RemovePhoto: false,
};

export default function ReportForm({
    screen,
    value,
    run,
    busy,
    userQuery,
    reload,
    back,
    setStatus,
    tab,
}) {
    const [draft, setDraft] = useState({ ...blankReport, ...screen.report });
    const setField = (key, text) => setDraft(current => ({ ...current, [key]: text }));
    function pickPhoto() {
        run(async () => {
            const result = await launchImageLibrary({
                mediaType: 'photo',
                includeBase64: true,
                quality: 0.7,
                selectionLimit: 1,
            });
            if (result.didCancel) return;
            if (result.errorCode || !result.assets?.length)
                throw new Error(result.errorMessage || 'Could not open the photo.');
            const image = result.assets[0];
            const data = image.base64;
            if (!data || !(data.startsWith('/9j/') || data.startsWith('iVBORw0KGgo')))
                throw new Error('Choose a JPEG or PNG photo.');
            const padding = data.endsWith('==') ? 2 : data.endsWith('=') ? 1 : 0;
            if ((data.length * 3) / 4 - padding > 2097152) {
                throw new Error('Choose a smaller photo. The API accepts up to 2 MB.');
            }
            setDraft(current => ({
                ...current,
                PhotoBase64: image.base64,
                PhotoPreview: image.uri,
                RemovePhoto: false,
            }));
        });
    }

    function saveReport() {
        run(async () => {
            if (!draft.ItemName.trim() || !draft.Location.trim() || !draft.CategoryId) {
                throw new Error('Enter an item name and location, and select a category.');
            }
            const {
                ItemName,
                ReportType,
                CategoryId,
                Location,
                Description,
                PhotoBase64,
                RemovePhoto,
            } = draft;
            await request(
                '/reports' + (screen.id ? '/' + screen.id : '') + '?' + userQuery,
                screen.id ? 'PUT' : 'POST',
                {
                    ItemName,
                    ReportType,
                    CategoryId,
                    Location,
                    Description,
                    PhotoBase64,
                    RemovePhoto,
                },
            );
            reload();
            if (screen.id) back();
            else {
                setStatus('All');
                tab('My Reports');
            }
        });
    }

    if (!value) return null;
    if (!value.length)
        return <Text style={styles.muted}>No categories available. Refresh to try again.</Text>;
    return (
        <View style={styles.card}>
            <Chips
                values={options(['Lost', 'Found'])}
                selected={draft.ReportType}
                onSelect={v => setField('ReportType', v)}
            />
            <Field
                label="Item name"
                value={draft.ItemName}
                onChangeText={v => setField('ItemName', v)}
                maxLength={120}
            />
            <Text style={styles.label}>Category</Text>
            <Chips
                selected={draft.CategoryId}
                values={value.map(c => ({ id: c.CategoryId, label: c.CategoryName }))}
                onSelect={v => setField('CategoryId', v)}
            />
            <Field
                label="Location"
                value={draft.Location}
                onChangeText={v => setField('Location', v)}
                maxLength={150}
            />
            <Field
                label="Description"
                value={draft.Description || ''}
                multiline
                onChangeText={v => setField('Description', v)}
                maxLength={1000}
            />
            {!draft.RemovePhoto && (draft.PhotoPreview || draft.PhotoUrl) && (
                <>
                    <Image
                        style={styles.cover}
                        source={{ uri: draft.PhotoPreview || photoUrl(draft.PhotoUrl) }}
                    />
                    <Button
                        title="Remove photo"
                        secondary
                        disabled={busy}
                        onPress={() =>
                            setDraft(current => ({
                                ...current,
                                PhotoPreview: null,
                                PhotoBase64: null,
                                RemovePhoto: true,
                            }))
                        }
                    />
                </>
            )}
            <Button title="Choose a photo" secondary onPress={pickPhoto} disabled={busy} />
            <Button
                title={screen.id ? 'Save changes' : 'Submit report'}
                onPress={saveReport}
                disabled={busy}
            />
        </View>
    );
}
