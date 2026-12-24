package com.ecosaathi.logic;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import org.junit.jupiter.api.Test;

class StageRulesTest {

    @Test
    void followsTheWorkflowOrder() {
        assertTrue(StageRules.isAllowed("pending", "accepted"));
        assertTrue(StageRules.isAllowed("accepted", "in-progress"));
        assertTrue(StageRules.isAllowed("in-progress", "resolved"));
        assertTrue(StageRules.isAllowed("accepted", "rejected"));
    }

    @Test
    void refusesSkippingAndReopening() {
        assertFalse(StageRules.isAllowed("pending", "resolved"));
        assertFalse(StageRules.isAllowed("pending", "in-progress"));
        assertFalse(StageRules.isAllowed("resolved", "pending"));
        assertFalse(StageRules.isAllowed("rejected", "accepted"));
        assertFalse(StageRules.isAllowed("unknown", "accepted"));
    }

    @Test
    void explainsTheProblem() {
        assertEquals("This complaint is already resolved and closed.", StageRules.warning("resolved", "accepted"));
        assertTrue(StageRules.warning("pending", "in-progress").contains("Accept Task"));
    }
}
