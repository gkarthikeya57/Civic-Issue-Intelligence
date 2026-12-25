package com.civicintelligence.repository;

import com.civicintelligence.entity.Subcategory;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;

public interface SubcategoryRepository extends JpaRepository<Subcategory, Long> {
    List<Subcategory> findByCategoryCode(String categoryCode);
    Optional<Subcategory> findByCode(String code);
}
