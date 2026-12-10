import React, { useEffect, useRef } from 'react';
import { Animated, Easing, ViewStyle } from 'react-native';

interface Props {
  children: React.ReactNode;
  /** Retraso antes de empezar (ms). Úsalo para cascada entre tarjetas. */
  delay?: number;
  /** Duración de la animación (ms). */
  duration?: number;
  /** Desplazamiento vertical inicial en px (sube hasta 0). */
  offset?: number;
  style?: ViewStyle | ViewStyle[];
}

/**
 * Entrada sutil: aparece con fundido mientras sube un poco.
 * Usa el Animated nativo (sin dependencias extra) con driver nativo.
 */
export function FadeIn({ children, delay = 0, duration = 420, offset = 14, style }: Props) {
  const progress = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const anim = Animated.timing(progress, {
      toValue: 1,
      duration,
      delay,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    });
    anim.start();
    return () => anim.stop();
  }, [progress, delay, duration]);

  return (
    <Animated.View
      style={[
        style,
        {
          opacity: progress,
          transform: [
            {
              translateY: progress.interpolate({
                inputRange: [0, 1],
                outputRange: [offset, 0],
              }),
            },
          ],
        },
      ]}
    >
      {children}
    </Animated.View>
  );
}
