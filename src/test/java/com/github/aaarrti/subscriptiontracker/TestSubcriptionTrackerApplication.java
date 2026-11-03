package com.github.aaarrti.subscriptiontracker;

import org.springframework.boot.SpringApplication;

public class TestSubcriptionTrackerApplication {

  public static void main(String[] args) {
    SpringApplication.from(SubcriptionTrackerApplication::main)
        .with(TestcontainersConfiguration.class)
        .run(args);
  }
}
