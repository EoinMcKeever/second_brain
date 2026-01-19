import React, { useEffect, useState } from 'react';
import { StyleSheet, Pressable, Animated } from 'react-native';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import { View, Text } from '@/components/Themed';
import Colors from '@/constants/Colors';
import { spacing, borderRadius, typography } from '@/constants/Theme';
import { useColorScheme } from '@/components/useColorScheme';
import { useDecksStore } from '@/stores/useDecksStore';
import { useCardsStore } from '@/stores/useCardsStore';
import type { CardRating } from '@/types/models';

const RATINGS: { key: CardRating; label: string; color: string; description: string }[] = [
  { key: 'again', label: 'Again', color: '#E53E3E', description: '< 1 min' },
  { key: 'hard', label: 'Hard', color: '#DD6B20', description: '~1 day' },
  { key: 'good', label: 'Good', color: '#38A169', description: '~3 days' },
  { key: 'easy', label: 'Easy', color: '#3182CE', description: '~1 week' },
];

export default function FlashcardReviewScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? 'light'];

  const [isFlipped, setIsFlipped] = useState(false);
  const [flipAnimation] = useState(new Animated.Value(0));
  const [reviewedCount, setReviewedCount] = useState(0);

  const { getDeckById, refreshDeckCounts } = useDecksStore();
  const { currentReviewCard, reviewQueue, startReview, submitReview, dueCards } = useCardsStore();

  const deck = getDeckById(id!);
  const totalDue = dueCards.filter(c => c.deckId === id).length;
  const remainingCards = reviewQueue.length + (currentReviewCard ? 1 : 0);

  useEffect(() => {
    if (id) {
      startReview(id);
    }
  }, [id]);

  useEffect(() => {
    // Reset flip state when card changes
    setIsFlipped(false);
    flipAnimation.setValue(0);
  }, [currentReviewCard?.id]);

  const handleFlip = () => {
    const toValue = isFlipped ? 0 : 1;
    Animated.spring(flipAnimation, {
      toValue,
      friction: 8,
      tension: 10,
      useNativeDriver: true,
    }).start();
    setIsFlipped(!isFlipped);
  };

  const handleRating = async (rating: CardRating) => {
    if (!currentReviewCard) return;

    try {
      await submitReview(currentReviewCard.id, rating);
      setReviewedCount(prev => prev + 1);
      setIsFlipped(false);
      flipAnimation.setValue(0);
    } catch (error) {
      console.error('Failed to submit review:', error);
    }
  };

  const handleFinish = () => {
    refreshDeckCounts();
    router.back();
  };

  // Interpolate rotation for flip animation
  const frontInterpolate = flipAnimation.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '180deg'],
  });
  const backInterpolate = flipAnimation.interpolate({
    inputRange: [0, 1],
    outputRange: ['180deg', '360deg'],
  });

  const frontAnimatedStyle = {
    transform: [{ rotateY: frontInterpolate }],
  };
  const backAnimatedStyle = {
    transform: [{ rotateY: backInterpolate }],
  };

  // Review complete state
  if (!currentReviewCard && reviewedCount > 0) {
    return (
      <>
        <Stack.Screen options={{ title: 'Review Complete' }} />
        <View style={[styles.container, { backgroundColor: colors.background }]}>
          <View style={styles.completeContainer}>
            <View style={[styles.completeIcon, { backgroundColor: colors.success + '20' }]}>
              <FontAwesome name="check-circle" size={64} color={colors.success} />
            </View>
            <Text style={[styles.completeTitle, { color: colors.text }]}>Well Done!</Text>
            <Text style={[styles.completeSubtitle, { color: colors.secondaryText }]}>
              You reviewed {reviewedCount} {reviewedCount === 1 ? 'card' : 'cards'}
            </Text>
            <Pressable
              style={[styles.finishButton, { backgroundColor: colors.primary }]}
              onPress={handleFinish}
            >
              <Text style={styles.finishButtonText}>Back to Deck</Text>
            </Pressable>
          </View>
        </View>
      </>
    );
  }

  // No cards to review
  if (!currentReviewCard) {
    return (
      <>
        <Stack.Screen options={{ title: 'Review' }} />
        <View style={[styles.container, { backgroundColor: colors.background }]}>
          <View style={styles.emptyContainer}>
            <FontAwesome name="calendar-check-o" size={64} color={colors.secondaryText} />
            <Text style={[styles.emptyTitle, { color: colors.text }]}>No Cards Due</Text>
            <Text style={[styles.emptySubtitle, { color: colors.secondaryText }]}>
              Great job! Come back later for more reviews.
            </Text>
            <Pressable
              style={[styles.finishButton, { backgroundColor: colors.primary }]}
              onPress={() => router.back()}
            >
              <Text style={styles.finishButtonText}>Back to Deck</Text>
            </Pressable>
          </View>
        </View>
      </>
    );
  }

  return (
    <>
      <Stack.Screen
        options={{
          title: deck?.title || 'Review',
          headerRight: () => (
            <Pressable onPress={handleFinish} style={{ marginRight: spacing.sm }}>
              <FontAwesome name="times" size={20} color={colors.secondaryText} />
            </Pressable>
          ),
        }}
      />

      <View style={[styles.container, { backgroundColor: colors.background }]}>
        {/* Progress */}
        <View style={styles.progressContainer}>
          <View style={[styles.progressBar, { backgroundColor: colors.border }]}>
            <View
              style={[
                styles.progressFill,
                {
                  backgroundColor: colors.primary,
                  width: totalDue > 0 ? `${((totalDue - remainingCards) / totalDue) * 100}%` : '0%',
                },
              ]}
            />
          </View>
          <Text style={[styles.progressText, { color: colors.secondaryText }]}>
            {remainingCards} {remainingCards === 1 ? 'card' : 'cards'} remaining
          </Text>
        </View>

        {/* Flashcard */}
        <Pressable style={styles.cardContainer} onPress={handleFlip}>
          {/* Front of card */}
          <Animated.View
            style={[
              styles.card,
              { backgroundColor: colors.cardBackground },
              frontAnimatedStyle,
              styles.cardFront,
            ]}
          >
            <Text style={[styles.cardLabel, { color: colors.secondaryText }]}>QUESTION</Text>
            <Text style={[styles.cardText, { color: colors.text }]}>
              {currentReviewCard.front}
            </Text>
            <View style={styles.tapHint}>
              <FontAwesome name="hand-pointer-o" size={16} color={colors.secondaryText} />
              <Text style={[styles.tapHintText, { color: colors.secondaryText }]}>
                Tap to reveal answer
              </Text>
            </View>
          </Animated.View>

          {/* Back of card */}
          <Animated.View
            style={[
              styles.card,
              { backgroundColor: colors.cardBackground },
              backAnimatedStyle,
              styles.cardBack,
            ]}
          >
            <Text style={[styles.cardLabel, { color: colors.secondaryText }]}>ANSWER</Text>
            <Text style={[styles.cardText, { color: colors.text }]}>
              {currentReviewCard.back}
            </Text>
          </Animated.View>
        </Pressable>

        {/* Rating Buttons */}
        {isFlipped && (
          <View style={styles.ratingsContainer}>
            <Text style={[styles.ratingPrompt, { color: colors.secondaryText }]}>
              How well did you remember?
            </Text>
            <View style={styles.ratingsRow}>
              {RATINGS.map(rating => (
                <Pressable
                  key={rating.key}
                  style={[styles.ratingButton, { backgroundColor: rating.color + '15' }]}
                  onPress={() => handleRating(rating.key)}
                >
                  <Text style={[styles.ratingLabel, { color: rating.color }]}>
                    {rating.label}
                  </Text>
                  <Text style={[styles.ratingDescription, { color: colors.secondaryText }]}>
                    {rating.description}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>
        )}

        {/* Show answer prompt when not flipped */}
        {!isFlipped && (
          <View style={styles.showAnswerContainer}>
            <Pressable
              style={[styles.showAnswerButton, { backgroundColor: colors.primary }]}
              onPress={handleFlip}
            >
              <Text style={styles.showAnswerText}>Show Answer</Text>
            </Pressable>
          </View>
        )}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  progressContainer: {
    padding: spacing.md,
    alignItems: 'center',
  },
  progressBar: {
    width: '100%',
    height: 4,
    borderRadius: 2,
    overflow: 'hidden',
    marginBottom: spacing.sm,
  },
  progressFill: {
    height: '100%',
    borderRadius: 2,
  },
  progressText: {
    ...typography.caption,
  },
  cardContainer: {
    flex: 1,
    padding: spacing.lg,
    justifyContent: 'center',
  },
  card: {
    position: 'absolute',
    left: spacing.lg,
    right: spacing.lg,
    top: spacing.lg,
    bottom: spacing.lg,
    borderRadius: borderRadius.lg,
    padding: spacing.xl,
    justifyContent: 'center',
    alignItems: 'center',
    backfaceVisibility: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  cardFront: {
    zIndex: 1,
  },
  cardBack: {
    zIndex: 0,
  },
  cardLabel: {
    ...typography.caption,
    fontWeight: '600',
    letterSpacing: 1,
    position: 'absolute',
    top: spacing.lg,
  },
  cardText: {
    ...typography.h2,
    textAlign: 'center',
    lineHeight: 32,
  },
  tapHint: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    position: 'absolute',
    bottom: spacing.lg,
  },
  tapHintText: {
    ...typography.caption,
  },
  ratingsContainer: {
    padding: spacing.lg,
    paddingTop: 0,
  },
  ratingPrompt: {
    ...typography.body,
    textAlign: 'center',
    marginBottom: spacing.md,
  },
  ratingsRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  ratingButton: {
    flex: 1,
    paddingVertical: spacing.md,
    borderRadius: borderRadius.md,
    alignItems: 'center',
  },
  ratingLabel: {
    ...typography.body,
    fontWeight: '600',
  },
  ratingDescription: {
    ...typography.caption,
    marginTop: 2,
  },
  showAnswerContainer: {
    padding: spacing.lg,
    paddingTop: 0,
  },
  showAnswerButton: {
    height: 56,
    borderRadius: borderRadius.md,
    justifyContent: 'center',
    alignItems: 'center',
  },
  showAnswerText: {
    color: '#fff',
    ...typography.body,
    fontWeight: '600',
    fontSize: 18,
  },
  completeContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.xl,
  },
  completeIcon: {
    width: 120,
    height: 120,
    borderRadius: 60,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: spacing.xl,
  },
  completeTitle: {
    ...typography.h1,
    marginBottom: spacing.sm,
  },
  completeSubtitle: {
    ...typography.body,
    marginBottom: spacing.xl,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.xl,
    gap: spacing.md,
  },
  emptyTitle: {
    ...typography.h2,
    marginTop: spacing.md,
  },
  emptySubtitle: {
    ...typography.body,
    textAlign: 'center',
    marginBottom: spacing.lg,
  },
  finishButton: {
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
    borderRadius: borderRadius.md,
  },
  finishButtonText: {
    color: '#fff',
    ...typography.body,
    fontWeight: '600',
  },
});
