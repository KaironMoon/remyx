import React from 'react';
import {View, Text, StyleSheet} from 'react-native';
import Icon from 'react-native-vector-icons/Ionicons';
import {Colors} from '../../constants/Colors';
import {Typography} from '../../constants/Typography';

export const EmptyState: React.FC = () => {
  return (
    <View style={styles.container}>
      <Icon name="medkit-outline" size={80} color={Colors.gray[400]} />
      <Text style={styles.title}>등록된 약이 없습니다</Text>
      <Text style={styles.subtitle}>
        첫 번째 약을 추가해보세요
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  title: {
    fontSize: Typography.fontSize.xl,
    fontWeight: Typography.fontWeight.semibold,
    color: Colors.text.primary,
    marginTop: 16,
    marginBottom: 8,
  },
  subtitle: {
    fontSize: Typography.fontSize.md,
    color: Colors.text.secondary,
    textAlign: 'center',
  },
});
